"""Local-only, one-time setup. No default passwords are stored in the repository."""

import argparse
import secrets

import pyotp

from .access import Staff, passwd, provision
from .store import audit, cipher, now, put, require, setup_db, transaction


def bootstrap(db, sample=False, admins=None):
    require(
        not db.execute("SELECT 1 FROM users").fetchone(), "Already initialized", 409
    )
    people = admins or [
        ("EMP-10021", "Farhana Akter", "Admin", "*"),
        ("EMP-10022", "Asif Rahman", "Admin", "*"),
    ]
    if sample:
        people += [
            ("EMP-20417", "Tanvir Hasan", "Maker", "0112,0207,0410,0301"),
            ("EMP-30114", "Arif Chowdhury", "Checker", "*"),
            ("BR-0112-07", "Rakib Uddin", "Branch uploader", "0112"),
            ("AUD-0007", "Shirin Sultana", "Auditor", "*"),
            ("TRAIN-01", "Nadia Khan", "Training author", "*"),
            ("COMP-01", "Imran Ahmed", "Compliance reviewer", "*"),
            ("WRITE-01", "Nusrat Jahan", "Writer", "*"),
            ("EDIT-01", "Jamil Hasan", "Editor", "*"),
        ]
    credentials = {}
    for staff, name, role, branch, *email in people:
        account = Staff(
            id=staff,
            name=name,
            role=role,
            branch=branch,
            unit=(
                "Gulshan"
                if role in ("Maker", "Writer", "Training author")
                else "Motijheel"
            )
            if sample
            else "",
            method="Local",
            email=email[0] if email else staff.lower() + "@bank.example",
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
    parser.add_argument(
        "--admin",
        action="append",
        nargs=3,
        metavar=("STAFF_ID", "NAME", "EMAIL"),
        help="Supply twice when setting up a bank",
    )
    parser.add_argument(
        "--reissue-training",
        action="store_true",
        help="Replace unused invitations in the training workspace",
    )
    args = parser.parse_args()
    if not (args.sample or args.reissue_training) and len(args.admin or []) != 2:
        parser.error(
            "Provide two --admin STAFF_ID NAME EMAIL options, or use --sample for training"
        )
    if args.admin and (args.sample or args.reissue_training):
        parser.error("Separate training and bank installations")
    setup_db()
    with transaction() as db:
        if args.reissue_training:
            from .store import get

            require(get(db, "sample"), "Training workspaces only")
            result = {}
            for row in db.execute(
                "SELECT * FROM users WHERE state='Invited' AND method='Local'"
            ).fetchall():
                temp = secrets.token_urlsafe(16)
                db.execute(
                    "UPDATE users SET hash=?,secret=?,expires=?,failures=0,locked=0 WHERE id=?",
                    (
                        passwd(temp),
                        cipher().encrypt(pyotp.random_base32().encode()),
                        now() + 86400,
                        row["id"],
                    ),
                )
                result[row["role"] + " · " + row["id"]] = temp
            audit(db, "System", "Reissued unused training invitations")
        else:
            result = bootstrap(
                db,
                args.sample,
                [(i, n, "Admin", "*", email) for i, n, email in args.admin or []],
            )
    print("Hand each invitation to its owner in person. Each expires in 24 hours.")
    for label, password in result.items():
        print(label, password)
