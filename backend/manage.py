#!/usr/bin/env python
"""WP-CLI style management utility for AI-Native CMS.

Commands:
    python manage.py seed       - Seeds default categories and tags into Supabase
    python manage.py run-agent  - Runs an agent task headless
    python manage.py status     - Displays system health and stats
"""

import argparse
import asyncio
import sys
from app.core.supabase import get_admin_client
from app.agents.runner import AgentRunner


def cmd_seed_users(args):
    print("Seeding default admin and editor accounts...")
    admin_client = get_admin_client()
    default_accounts = [
        {
            "email": "admin@aether.com",
            "password": "admin@aether007",
            "role": "admin",
            "full_name": "Aether Admin",
        },
        {
            "email": "editor@aether.com",
            "password": "editor@aether007",
            "role": "editor",
            "full_name": "Aether Editor",
        },
        {
            "email": "author@aether.com",
            "password": "author@aether007",
            "role": "author",
            "full_name": "Aether Author",
        },
    ]

    for acc in default_accounts:
        email = acc["email"]
        pwd = acc["password"]
        role = acc["role"]
        full_name = acc["full_name"]

        try:
            users = admin_client.auth.admin.list_users()
            existing = next((u for u in users if getattr(u, "email", "") == email), None)
            if existing:
                print(f"  Updating credentials for {email} ({existing.id})...")
                admin_client.auth.admin.update_user_by_id(
                    existing.id,
                    {
                        "password": pwd,
                        "email_confirm": True,
                        "user_metadata": {"full_name": full_name, "role": role},
                    },
                )
                user_id = existing.id
            else:
                print(f"  Creating user {email}...")
                resp = admin_client.auth.admin.create_user({
                    "email": email,
                    "password": pwd,
                    "email_confirm": True,
                    "user_metadata": {"full_name": full_name, "role": role},
                })
                user_id = str(resp.user.id)

            admin_client.table("profiles").upsert({
                "id": user_id,
                "email": email,
                "full_name": full_name,
                "role": role,
            }, on_conflict="id").execute()
            print(f"  [User OK] {email} -> Role: {role}")
        except Exception as e:
            print(f"  [User Error] {email}: {e}")
    print("User seed complete.")


def cmd_seed(args):
    print("Seeding default categories and tags into Supabase...")
    client = get_admin_client()
    categories = [
        {"name": "Technology", "slug": "technology", "description": "Software platforms, cloud infrastructure, and modern tooling."},
        {"name": "AI & Research", "slug": "ai-research", "description": "Artificial intelligence, agents, embeddings, and RAG systems."},
        {"name": "Engineering", "slug": "engineering", "description": "Architecture, backend design, security, and best practices."},
        {"name": "Product", "slug": "product", "description": "Product strategy, launches, release notes, and user guides."},
        {"name": "Operations", "slug": "operations", "description": "Governance, editorial workflows, compliance, and playbooks."},
    ]
    for cat in categories:
        try:
            client.table("categories").upsert(cat, on_conflict="slug").execute()
            print(f"  [Category] {cat['name']} ({cat['slug']}) OK")
        except Exception as e:
            print(f"  [Category Error] {e}")

    tags = ["Generative AI", "FastAPI", "Next.js", "Supabase", "Google ADK", "pgvector"]
    for t in tags:
        slug = t.lower().replace(" ", "-")
        try:
            client.table("tags").upsert({"name": t, "slug": slug}, on_conflict="slug").execute()
            print(f"  [Tag] {t} OK")
        except Exception as e:
            print(f"  [Tag Error] {e}")
    print("Seed complete.")

    # Also seed users
    cmd_seed_users(args)


def cmd_run_agent(args):
    print(f"Executing agent '{args.agent}' with task: '{args.task}'...")
    res = asyncio.run(AgentRunner.run_task(
        user_id="00000000-0000-0000-0000-000000000000",
        agent_name=args.agent,
        task=args.task,
    ))
    print(f"Agent Run Result: {res}")


def cmd_status(args):
    client = get_admin_client()
    try:
        content_res = client.table("content").select("id").execute()
        media_res = client.table("media").select("id").execute()
        approvals_res = client.table("approvals").select("id").eq("status", "pending").execute()
        print("=== AetherCMS Status ===")
        print(f"Total Content Items: {len(content_res.data or [])}")
        print(f"Total Media Assets: {len(media_res.data or [])}")
        print(f"Pending Approvals:   {len(approvals_res.data or [])}")
    except Exception as e:
        print(f"Error querying Supabase: {e}")


def main():
    parser = argparse.ArgumentParser(description="AetherCMS Management CLI (WP-CLI equivalent)")
    subparsers = parser.add_subparsers(dest="command")

    # seed
    subparsers.add_parser("seed", help="Seed default taxonomies and users into Supabase")

    # seed-users
    subparsers.add_parser("seed-users", help="Seed default admin and editor accounts")

    # status
    subparsers.add_parser("status", help="Show system status and counts")

    # run-agent
    agent_parser = subparsers.add_parser("run-agent", help="Run an agent task headless")
    agent_parser.add_argument("--agent", default="coordinator", help="Agent name: coordinator, content_intelligence, media_intelligence, content_knowledge")
    agent_parser.add_argument("--task", required=True, help="Task description or prompt")

    args = parser.parse_args()
    if args.command == "seed":
        cmd_seed(args)
    elif args.command == "seed-users":
        cmd_seed_users(args)
    elif args.command == "status":
        cmd_status(args)
    elif args.command == "run-agent":
        cmd_run_agent(args)
    else:
        parser.print_help()


if __name__ == "__main__":
    main()
