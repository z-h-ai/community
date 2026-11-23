#!/usr/bin/env python3
"""从 full.json 确定性派生其余场景文件（empty/partial/votes-hidden/submissions-disabled/read-fail）。

用法（在本目录执行）::

    python3 generate.py            # 覆盖写出生成 5 个场景文件
    python3 generate.py --check    # 只校验已生成的文件与派生结果一致，不写盘

派生规则与 docs/design-system/data/scenes.py 保持一致（partial/votes-hidden/
submissions-disabled 的变异完全相同），只增加本目录的场景扩展字段：
- empty：全部集合为空（保留 clock/locale 等标量字段）；
- read-fail：`readFail: true`，demo reader 读取时抛错（Q BLOCK-03 故障开关）。
身份字段（users[].role、memberships[].role）是 full.json 的一部分，随派生原样继承。
"""
from __future__ import annotations

import argparse
import copy
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
FULL = HERE / "full.json"

DERIVED_SCENES = (
    "empty",
    "partial",
    "votes-hidden",
    "submissions-disabled",
    "read-fail",
)


def load_full() -> dict:
    data = json.loads(FULL.read_text(encoding="utf-8"))
    if data.get("scene") != "full":
        raise SystemExit(f"{FULL} 必须是 full 场景（实际 scene={data.get('scene')}）")
    return data


def derive(scene: str, full: dict) -> dict:
    data = copy.deepcopy(full)
    data["scene"] = scene

    if scene == "empty":
        for key, value in data.items():
            if isinstance(value, list):
                data[key] = []
        data["readFail"] = False
        return data

    data["readFail"] = False

    if scene == "partial":
        # 与 scenes.py 的 partial 相同：ev-next 封面回退 + 长标题，user-6 退出组织。
        event = next(e for e in data["events"] if e["id"] == "ev-next")
        event["coverImage"] = None
        event["title"] = "街区数据工作坊：社区公共空间的无障碍路线记录与开放数据实践"
        data["memberships"] = [
            m for m in data["memberships"] if m["userId"] != "user-6"
        ]
        return data

    if scene in ("votes-hidden", "submissions-disabled"):
        event = next(e for e in data["events"] if e["id"] == "ev-lab")
        field = "showVotesOnGallery" if scene == "votes-hidden" else "submissionsEnabled"
        event[field] = False
        return data

    if scene == "read-fail":
        data["readFail"] = True
        return data

    raise SystemExit(f"未知场景: {scene}")


def dump(data: dict) -> str:
    # 缩进对齐仓库 .editorconfig（tab, size 4）。
    return json.dumps(data, ensure_ascii=False, indent="\t") + "\n"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--check",
        action="store_true",
        help="校验已生成文件与派生结果一致，不写盘",
    )
    opts = parser.parse_args()

    full = load_full()
    failures: list[str] = []

    for scene in DERIVED_SCENES:
        target = HERE / f"{scene}.json"
        expected = derive(scene, full)
        if opts.check:
            # 按结构比较（而非字节）：文件可能被 biome 等格式化工具重排，内容不变即可。
            try:
                actual = json.loads(target.read_text(encoding="utf-8"))
            except json.JSONDecodeError as exc:
                failures.append(f"{target.name} 不是合法 JSON：{exc}")
                continue
            if actual != expected:
                failures.append(f"{target.name} 与派生结果不一致（重新运行 generate.py 可修复）")
            else:
                print(f"PASS {scene}.json 与 full.json 派生结果一致")
            continue
        target.write_text(dump(expected), encoding="utf-8")
        print(f"WROTE {target.name}")

    if failures:
        for line in failures:
            print(f"FAIL {line}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
