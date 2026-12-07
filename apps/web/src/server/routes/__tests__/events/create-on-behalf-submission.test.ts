import { describe, expect, it } from "vitest";

// HH-ITER-R1-A5：管理员代提交——createSubmissionSchema 收录可选 userId。
//
// 口径：缺省 = 当前登录用户本人提交（与签到代签 checkin.ts 同构）；
// userId≠self 仅活动管理面（canManageEventRegistrations）或平台超管
// （isAdmin）可走，无旁路 403。schema 只做宽松外层兜底，权限闸在
// 处理器里校验（与 teamLeaderId 同款分层）。
import { createSubmissionSchema } from "../../event-projects";

const BASE = {
	name: "代提交测试作品",
	communityUseAuthorization: true,
};

describe("createSubmissionSchema 收录 on-behalf userId", () => {
	it("显式 userId 接受（管理员代提交）", () => {
		const result = createSubmissionSchema.safeParse({
			...BASE,
			userId: "user-target-1",
		});
		expect(result.success).toBe(true);
		if (result.success) {
			expect(result.data.userId).toBe("user-target-1");
		}
	});

	it("缺省 undefined（= 本人提交，默认路径不变）", () => {
		const result = createSubmissionSchema.safeParse(BASE);
		expect(result.success).toBe(true);
		if (result.success) {
			expect(result.data.userId).toBeUndefined();
		}
	});

	it("空串仍接受但语义无效——处理器按 falsy 回落本人（宽松外层兜底口径）", () => {
		const result = createSubmissionSchema.safeParse({
			...BASE,
			userId: "",
		});
		expect(result.success).toBe(true);
		if (result.success) {
			expect(result.data.userId).toBe("");
		}
	});
});
