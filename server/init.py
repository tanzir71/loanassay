"""Local-only, one-time setup. No default passwords are stored in the repository."""

import argparse
from .access import Staff, provision
from .store import setup_db, audit, transaction, require, put


def bootstrap(db, sample=False):
    require(
        not db.execute("SELECT 1 FROM users").fetchone(), "Already initialized", 409
    )
    people = [
        ("EMP-10021", "Farhana Akter", "Admin", "*"),
        ("EMP-10022", "Asif Rahman", "Admin", "*"),
    ]
    if sample:
        people += [
            ("EMP-20417", "Tanvir Hasan", "Maker", "0112,0207,0410,0301"),
            ("EMP-30114", "Arif Chowdhury", "Checker", "*"),
            ("BR-0112-07", "Rakib Uddin", "Branch uploader", "0112"),
            ("AUD-0007", "Shirin Sultana", "Auditor", "*"),
        ]
    credentials = {}
    for staff, name, role, branch in people:
        account = Staff(
            id=staff,
            name=name,
            role=role,
            branch=branch,
            method="Local",
            email=staff.lower() + "@bank.example",
        )
        credentials[f"{role} · {staff}"] = provision(db, account)
    put(db, "sample", sample)
    audit(db, "System", "Initialized shadow workspace")
    return credentials


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--sample",
        action="store_true",
        help="Create a separate training workspace with test staff",
    )
    args = parser.parse_args()
    setup_db()
    with transaction() as db:
        result = bootstrap(db, args.sample)
    print("Hand each invitation to its owner in person. Each expires in 24 hours.")
    for label, password in result.items():
        print(label, password)
