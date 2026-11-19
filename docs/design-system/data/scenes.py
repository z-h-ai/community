#!/usr/bin/env python3
"""生成可重放的中性 fixture，输出 JSON 到 stdout。身份独立于内容数量。"""
import argparse
import json
from pathlib import Path

from verify import verify


def project_submission(sub, event, project, users):
    """只投影公共字段。社区真实代码为准，本函数仅作 full 场景 DTO 的只读样例。"""
    public_users = {key: {field: user[field] for field in ("id", "name", "username") if field in user}
                    for key, user in users.items()}
    owner = public_users[project["ownerId"]]
    teammates = [public_users[i] for i in project["memberIds"] if i != owner["id"]]
    return {
        "id": sub["id"], "submissionId": sub["id"], "eventId": event["id"], "projectId": project["id"],
        "name": project["title"], "description": project.get("description", sub.get("description")),
        "demoUrl": None, "communityUseAuthorization": False, "status": sub["status"],
        "voteCount": sub["demoScore"], "attachments": [], "teamLeader": {**owner, "role": "LEADER"},
        "teamMembers": [{**member, "role": "MEMBER"} for member in teammates],
        "teamSize": 1 + len(teammates), "submitter": public_users[sub["userId"]],
        "event": {k: event[k] for k in ("id", "title", "startTime", "endTime")},
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("scene", choices=["full", "empty", "partial", "votes-hidden", "submissions-disabled"])
    parser.add_argument("--sample-detail-dto", action="store_true", help="只导出 full 场景 sub-map 的公共详情投影")
    args = parser.parse_args()
    baseline = Path(__file__).with_name("community-demo.json")
    data = json.loads(baseline.read_text(encoding="utf-8"))
    verify(data)
    if args.sample_detail_dto and args.scene != "full":
        parser.error("--sample-detail-dto 只支持 full，其他场景须按原权限和接口适配")
    data["scene"] = args.scene
    if args.scene == "empty":
        for k, value in data.items():
            if isinstance(value, list):
                data[k] = []
    elif args.scene == "partial":
        event = next(e for e in data["events"] if e["id"] == "ev-next")
        event["coverImage"] = None
        event["title"] = "街区数据工作坊：社区公共空间的无障碍路线记录与开放数据实践"
        data["memberships"] = [m for m in data["memberships"] if m["userId"] != "user-6"]
    elif args.scene in ("votes-hidden", "submissions-disabled"):
        event = next(e for e in data["events"] if e["id"] == "ev-lab")
        field = "showVotesOnGallery" if args.scene == "votes-hidden" else "submissionsEnabled"
        event[field] = False
    if args.sample_detail_dto:
        work = next(s for s in data["submissions"] if s["id"] == "sub-map")
        event = next(e for e in data["events"] if e["id"] == work["eventId"])
        project = next(p for p in data["projects"] if p["id"] == work["projectId"])
        dto = project_submission(work, event, project, {u["id"]: u for u in data["users"]})
        data = {"success": True, "data": dto}
    print(json.dumps(data, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
