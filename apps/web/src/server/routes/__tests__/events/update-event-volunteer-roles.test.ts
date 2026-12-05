/**
 * Event Update Volunteer Role Sync Tests
 *
 * 保存活动时按角色做差异同步：保留仍在列表里的角色记录，避免级联删除已有的志愿者申请。
 */

import { beforeEach, describe, expect, it, vi } from "vitest";

const { dbMock, txMock } = vi.hoisted(() => {
	const txMock = {
		eventVolunteerRole: {
			findMany: vi.fn(),
			update: vi.fn(),
			deleteMany: vi.fn(),
			createMany: vi.fn(),
		},
		eventVolunteerRegistration: {
			findMany: vi.fn(),
		},
		eventQuestion: {
			findMany: vi.fn(),
			update: vi.fn(),
			create: vi.fn(),
			deleteMany: vi.fn(),
		},
		event: {
			update: vi.fn(),
		},
	};
	const dbMock = {
		event: {
			findUnique: vi.fn(),
			update: vi.fn(),
		},
		$transaction: vi.fn(),
	};

	return { dbMock, txMock };
});

vi.mock("@community/lib-server/database", () => ({ db: dbMock }));
vi.mock("@community/lib-server/storage", () => ({
	getPublicStorageUrl: (value: string) => value,
}));

import { updateEvent } from "@community/lib-server/database/prisma/queries/events";

const EVENT_ID = "event-1";

// 活动里已有的角色记录：id 是「活动-角色」记录的主键，volunteerRoleId 是角色目录的 id
const SIGNUP_ROLE = { id: "evr-signup", volunteerRoleId: "role-signup" };
const PHOTO_ROLE = { id: "evr-photo", volunteerRoleId: "role-photo" };

const incomingRole = (volunteerRoleId: string, recruitCount = 2) => ({
	volunteerRoleId,
	recruitCount,
	description: "desc",
	requireApproval: true,
});

beforeEach(() => {
	vi.clearAllMocks();
	dbMock.event.findUnique.mockResolvedValue({ id: EVENT_ID });
	dbMock.$transaction.mockImplementation(async (callback) =>
		callback(txMock),
	);
	txMock.event.update.mockResolvedValue({ id: EVENT_ID });
	txMock.eventVolunteerRole.findMany.mockResolvedValue([
		SIGNUP_ROLE,
		PHOTO_ROLE,
	]);
	txMock.eventVolunteerRole.update.mockResolvedValue({});
	txMock.eventVolunteerRole.deleteMany.mockResolvedValue({ count: 0 });
	txMock.eventVolunteerRole.createMany.mockResolvedValue({ count: 0 });
	// 默认没有任何志愿者申请
	txMock.eventVolunteerRegistration.findMany.mockResolvedValue([]);
});

describe("updateEvent volunteer roles", () => {
	it("keeps existing role records when the list is unchanged", async () => {
		await updateEvent(EVENT_ID, {
			title: "Updated title",
			volunteerRoles: [
				incomingRole("role-signup"),
				incomingRole("role-photo"),
			],
		});

		expect(txMock.eventVolunteerRole.deleteMany).not.toHaveBeenCalled();
		expect(txMock.eventVolunteerRole.createMany).not.toHaveBeenCalled();
		expect(txMock.eventVolunteerRole.update).toHaveBeenCalledTimes(2);
		expect(txMock.eventVolunteerRole.update).toHaveBeenCalledWith(
			expect.objectContaining({
				where: {
					eventId_volunteerRoleId: {
						eventId: EVENT_ID,
						volunteerRoleId: "role-signup",
					},
				},
			}),
		);
	});

	it("updates recruit info of a kept role", async () => {
		await updateEvent(EVENT_ID, {
			volunteerRoles: [incomingRole("role-signup", 5)],
		});

		expect(txMock.eventVolunteerRole.update).toHaveBeenCalledWith(
			expect.objectContaining({
				data: {
					recruitCount: 5,
					description: "desc",
					requireApproval: true,
				},
			}),
		);
	});

	it("deletes a removed role only when nobody has applied for it", async () => {
		await updateEvent(EVENT_ID, {
			volunteerRoles: [incomingRole("role-signup")],
		});

		expect(txMock.eventVolunteerRole.deleteMany).toHaveBeenCalledTimes(1);
		expect(txMock.eventVolunteerRole.deleteMany).toHaveBeenCalledWith({
			where: {
				eventId: EVENT_ID,
				volunteerRoleId: { in: ["role-photo"] },
			},
		});
	});

	it("keeps a removed role that still has applications", async () => {
		// 签到角色的申请记录关联的是「活动-角色」记录 id
		txMock.eventVolunteerRegistration.findMany.mockResolvedValue([
			{ eventVolunteerRoleId: PHOTO_ROLE.id },
		]);

		await updateEvent(EVENT_ID, {
			volunteerRoles: [incomingRole("role-signup")],
		});

		expect(txMock.eventVolunteerRegistration.findMany).toHaveBeenCalledWith(
			expect.objectContaining({
				where: {
					eventId: EVENT_ID,
					eventVolunteerRoleId: { in: [PHOTO_ROLE.id] },
				},
			}),
		);
		expect(txMock.eventVolunteerRole.deleteMany).not.toHaveBeenCalled();
	});

	it("creates roles that are new to the event", async () => {
		await updateEvent(EVENT_ID, {
			volunteerRoles: [
				incomingRole("role-signup"),
				incomingRole("role-photo"),
				incomingRole("role-new", 3),
			],
		});

		expect(txMock.eventVolunteerRole.deleteMany).not.toHaveBeenCalled();
		expect(txMock.eventVolunteerRole.createMany).toHaveBeenCalledTimes(1);
		expect(txMock.eventVolunteerRole.createMany).toHaveBeenCalledWith({
			data: [
				{
					eventId: EVENT_ID,
					volunteerRoleId: "role-new",
					recruitCount: 3,
					description: "desc",
					requireApproval: true,
				},
			],
		});
	});

	it("ignores duplicate roles in the incoming list", async () => {
		await updateEvent(EVENT_ID, {
			volunteerRoles: [
				incomingRole("role-new", 3),
				incomingRole("role-new", 4),
			],
		});

		expect(txMock.eventVolunteerRole.createMany).toHaveBeenCalledWith({
			data: [
				expect.objectContaining({
					volunteerRoleId: "role-new",
					recruitCount: 3,
				}),
			],
		});
	});

	it("does not touch volunteer roles when they are not part of the update", async () => {
		await updateEvent(EVENT_ID, { title: "Only a title change" });

		expect(txMock.eventVolunteerRole.findMany).not.toHaveBeenCalled();
		expect(dbMock.event.update).toHaveBeenCalledWith(
			expect.objectContaining({ where: { id: EVENT_ID } }),
		);
	});

	it("passes a null deadline through so it can be cleared", async () => {
		await updateEvent(EVENT_ID, { registrationDeadline: null });

		expect(dbMock.event.update).toHaveBeenCalledWith(
			expect.objectContaining({
				data: expect.objectContaining({ registrationDeadline: null }),
			}),
		);
	});
});
