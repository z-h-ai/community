import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// TEAM-QR-01：启动自愈迁移与 Prisma 迁移文件的一致性。
//
// 生产容器 CMD 仅 `node apps/web/server.js`，部署管线没有 `prisma migrate deploy`：
// schema 新增列只在迁移文件里登记不会生效，必须同时在 instrumentation.ts 启动时
// 幂等补齐。两处 DDL 一旦漂移，生产库与迁移历史就会分叉——本测试逐句比对，
// 并钉死「失败只记日志不阻塞启动」的启动约定。

const { executeRawUnsafe } = vi.hoisted(() => ({
	executeRawUnsafe: vi.fn(),
}));

vi.mock("@community/lib-server/database/prisma/client", () => ({
	db: { $executeRawUnsafe: executeRawUnsafe },
}));

import { STARTUP_MIGRATIONS, register } from "../instrumentation";

const MIGRATIONS_DIR = path.resolve(
	__dirname,
	"../../../../packages/lib-server/src/database/prisma/migrations",
);

function normalize(statement: string) {
	return statement.replace(/\s+/g, " ").trim();
}

/** 去 `--` 注释行后按 `;` 切句，归一空白 */
function parseMigrationSql(sql: string) {
	const withoutComments = sql
		.split("\n")
		.filter((line) => !line.trimStart().startsWith("--"))
		.join("\n");
	return withoutComments
		.split(";")
		.map(normalize)
		.filter((statement) => statement.length > 0);
}

const ALL_STATEMENTS = STARTUP_MIGRATIONS.flatMap(
	(migration) => migration.statements,
);

let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
	vi.clearAllMocks();
	executeRawUnsafe.mockResolvedValue(0);
	vi.stubEnv("NEXT_RUNTIME", "nodejs");
	consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
	vi.spyOn(console, "log").mockImplementation(() => {});
});

afterEach(() => {
	vi.unstubAllEnvs();
	vi.restoreAllMocks();
});

describe("启动迁移表", () => {
	it("至少登记 displayUsername、teamJoinToken 与 pageSnapshot 三条迁移", () => {
		expect(STARTUP_MIGRATIONS.map((migration) => migration.name)).toEqual([
			"user.displayUsername",
			"event_project_submission.teamJoinToken",
			"event_project_submission.pageSnapshot",
		]);
	});

	it.each(
		STARTUP_MIGRATIONS.map(
			(migration) => [migration.name, migration] as const,
		),
	)("%s：instrumentation DDL 与迁移文件逐句一致", (_name, migration) => {
		const file = path.join(
			MIGRATIONS_DIR,
			migration.migration,
			"migration.sql",
		);
		expect(existsSync(file), `缺少迁移文件 ${file}`).toBe(true);

		const expected = parseMigrationSql(readFileSync(file, "utf8"));
		expect(expected.length).toBeGreaterThan(0);
		expect(migration.statements.map(normalize)).toEqual(expected);
	});

	it("DDL 可重复执行：每条语句都带幂等护栏（IF NOT EXISTS 或带 WHERE 的回填）", () => {
		for (const statement of ALL_STATEMENTS) {
			const idempotent =
				statement.includes("IF NOT EXISTS") ||
				/^UPDATE\b/i.test(statement);
			expect(idempotent, statement).toBe(true);
		}
	});

	it("teamJoinToken：真实表名 event_project_submission + 唯一索引", () => {
		const teamJoinMigration = STARTUP_MIGRATIONS.find(
			(migration) =>
				migration.migration === "20261128100000_add_team_join_token",
		);
		expect(teamJoinMigration).toBeDefined();
		const [alter, index] = teamJoinMigration.statements;

		expect(normalize(alter)).toBe(
			'ALTER TABLE "event_project_submission" ADD COLUMN IF NOT EXISTS "teamJoinToken" TEXT',
		);
		expect(normalize(index)).toBe(
			'CREATE UNIQUE INDEX IF NOT EXISTS "event_project_submission_teamJoinToken_key" ON "event_project_submission"("teamJoinToken")',
		);
	});
});

describe("register()", () => {
	it("按登记顺序逐条执行全部语句", async () => {
		await register();

		expect(executeRawUnsafe.mock.calls.map((call) => call[0])).toEqual(
			ALL_STATEMENTS,
		);
	});

	it("某条迁移失败只记日志：不抛错、不阻塞启动，且不影响其它迁移", async () => {
		executeRawUnsafe.mockRejectedValueOnce(
			new Error('relation "user" does not exist'),
		);

		await expect(register()).resolves.toBeUndefined();

		// 同一迁移内后续语句依赖失败语句（缺列时回填必败）→ 随之跳过；
		// 其它迁移照常执行（TEAM-QR-01 补列不应被旧迁移的失败拖累）
		const [failed] = STARTUP_MIGRATIONS[0].statements;
		const laterMigrations = STARTUP_MIGRATIONS.slice(1).flatMap(
			(migration) => migration.statements,
		);
		expect(executeRawUnsafe.mock.calls.map((call) => call[0])).toEqual([
			failed,
			...laterMigrations,
		]);
		expect(consoleErrorSpy).toHaveBeenCalledWith(
			"[startup-migration] ensure user.displayUsername failed:",
			expect.any(Error),
		);
	});

	it("非 nodejs runtime → 不触库", async () => {
		process.env.NEXT_RUNTIME = "edge";

		await register();

		expect(executeRawUnsafe).not.toHaveBeenCalled();
	});
});
