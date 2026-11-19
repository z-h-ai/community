const fs = require("node:fs");
const assert = require("node:assert/strict");
const expected = require("./oracle.json");

function verify(d) {
	const index = (rows) => {
		const map = new Map(rows.map((x) => [x.id, x]));
		assert.equal(map.size, rows.length, "ID 重复");
		return map;
	};
	const users = index(d.users),
		events = index(d.events),
		projects = index(d.projects);
	const subs = [...index(d.submissions).values()];
	for (const s of subs) {
		assert(
			events.has(s.eventId) &&
				projects.has(s.projectId) &&
				users.has(s.userId),
			"投稿有孤立外键",
		);
		assert(s.projectSnapshot?.title, "缺少作品快照");
	}
	const gallery = subs.filter(
		(s) => s.eventId === expected.event && s.status === "APPROVED",
	);
	assert.deepEqual(
		gallery.map((s) => s.id).sort(),
		[...expected.gallery].sort(),
		"本场作品集合",
	);
	assert.deepEqual(
		gallery
			.sort((a, b) => b.demoScore - a.demoScore)
			.slice(0, 5)
			.map((s) => s.id),
		expected.wall,
		"精选顺序",
	);
	const main = gallery.find((s) => s.id === expected.submission);
	assert.equal(main.projectId, expected.project);
	assert.equal(main.title, expected.submissionTitle);
	assert.equal(events.get(expected.event).title, expected.eventTitle);
	assert.deepEqual(
		projects
			.get(expected.project)
			.memberIds.map((id) => users.get(id)?.name),
		expected.members,
	);
	assert(
		projects.has(expected.standalone) &&
			!subs.some((s) => s.projectId === expected.standalone),
		"独立项目混入投稿",
	);
}

const sample = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
verify(sample);
for (const mutate of [
	(d) => {
		d.submissions.find((s) => s.id === expected.submission).eventId =
			expected.otherEvent;
	},
	(d) => {
		d.submissions.find((s) => s.id === expected.submission).demoScore = -1;
	},
	(d) => {
		d.projects.find((p) => p.id === expected.project).memberIds = [];
	},
]) {
	const bad = structuredClone(sample);
	mutate(bad);
	assert.throws(() => verify(bad), "故障注入未被独立预期发现");
}
console.log(
	"PASS fixture only; 3 mutation controls detected. Browser not tested.",
);
