"""Preview by default. Symlink only these skills into one project; never replace files."""
import argparse
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("project", type=Path)
parser.add_argument("--apply", action="store_true")
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
target = args.project.expanduser().resolve(strict=True)
if not target.is_dir():
    parser.error("Expected a project directory")
out = target / ".agents" / "skills"
if not out.resolve().is_relative_to(target):
    parser.error("The skills directory resolves outside this project")
todo = []
for item in sorted((root / "skills").glob("*/SKILL.md")):
    src = item.parent
    dest = out / src.name
    if dest.is_symlink() and dest.resolve() == src:
        print("Already linked", dest)
    elif dest.exists() or dest.is_symlink():
        parser.error(f"Existing skill, left untouched: {dest}")
    else:
        todo.append((src, dest))
for src, dest in todo:
    print("Link" if args.apply else "Preview", dest, "->", src)
    if args.apply:
        out.mkdir(exist_ok=True, parents=True)
        dest.symlink_to(src, target_is_directory=True)
