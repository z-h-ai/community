#!/usr/bin/env python3
"""检查规划输入的稳定关系；不访问网络、数据库或生产代码。"""
import argparse
import copy
import json
from pathlib import Path


class ContractError(ValueError):
    pass


def require(condition, reason):
    if not condition:
        raise ContractError(reason)


def indexed(rows, label):
    by_id = {row["id"]: row for row in rows}
    require(len(rows) == len(by_id), f"{label}: duplicate id")
    return by_id


def verify(data):
    users = indexed(data["users"], "users")
    orgs = indexed(data["organizations"], "organizations")
    events = indexed(data["events"], "events")
    projects = indexed(data["projects"], "projects")
    works = indexed(data["submissions"], "submissions")
    require([len(users), len(orgs), len(events), len(projects), len(works)] == [6, 1, 3, 7, 6], "baseline cardinalities")
    for event in events.values():
        require(event["organizationId"] in orgs, f'{event["id"]}: organization')
    for project in projects.values():
        members = project["memberIds"]
        require(project["ownerId"] in members and set(members) <= users.keys() and len(set(members)) == len(members), f'{project["id"]}: team')
    seen = set()
    for work in works.values():
        event = work["eventId"]
        proj = work["projectId"]
        require(event in events and proj in projects and work["userId"] in users, f'{work["id"]}: dangling foreign key')
        require((event, proj) not in seen, f'{work["id"]}: duplicate event/project')
        seen.add((event, proj))
    require(all(r["userId"] in users and r["eventId"] in events for r in data["registrations"]), "registration relation")
    require(all(m["userId"] in users and m["organizationId"] in orgs for m in data["memberships"]), "membership relation")
    require(all(p["authorId"] in users for p in data["posts"]), "post owner")
    require(all(t["assigneeId"] in users for t in data["tasks"]), "task assignee")
    eligible = [w for w in works.values() if w["eventId"] == "ev-lab" and w["status"] == "APPROVED"]
    require(len(eligible) == 6, "gallery cardinality")
    ordered = sorted(eligible, key=lambda w: (-w["demoScore"], w["id"]))
    require([w["id"] for w in ordered[:5]] == ["sub-map", "sub-swap", "sub-voices", "sub-river", "sub-caption"], "featured ids")
    first = works["sub-map"]
    require(first["eventId"] == "ev-lab" and first["projectId"] == "proj-map" and first["userId"] == "user-1", "canonical path")
    require([users[m]["name"] for m in projects["proj-map"]["memberIds"]] == ["林川", "何雨"], "canonical team")
    require(all(p != "proj-library" for _, p in seen), "independent project must remain independent")


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("file", nargs="?", type=Path, default=Path(__file__).with_name("community-demo.json"))
    p.add_argument("--negative-control", action="store_true", help="验证检查器能拒绝错配的投稿关系")
    opts = p.parse_args()
    data = json.loads(opts.file.read_text(encoding="utf-8"))
    verify(data)
    print("PASS: sample relations, independent project, featured order, canonical path")
    if opts.negative_control:
        broken = copy.deepcopy(data)
        broken["submissions"][0]["eventId"] = "ev-next"
        try:
            verify(broken)
        except ContractError as e:
            print("PASS: expected negative control rejected:", e)
        else:
            raise ContractError("negative control unexpectedly passed")


if __name__ == "__main__":
    main()
