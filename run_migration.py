"""
Run the initial schema migration against live Supabase.
Uses psycopg2 with the Supabase direct connection pooler.

Usage:
  python run_migration.py --connection-string "postgresql://postgres.tlyapiqucuxjoshfnurp:YOUR_DB_PASSWORD@aws-0-ap-south-1.pooler.supabase.com:5432/postgres"

Or paste the SQL into the Supabase Dashboard → SQL Editor → New Query → Run.
"""
import sys
import os
import argparse

def run_via_psycopg(connection_string: str, sql_path: str):
    import psycopg2
    print(f"Connecting to database...")
    conn = psycopg2.connect(connection_string)
    conn.autocommit = True
    cur = conn.cursor()
    
    with open(sql_path, "r", encoding="utf-8") as f:
        sql = f.read()
    
    print(f"Running migration ({len(sql)} bytes)...")
    try:
        cur.execute(sql)
        print("✓ Migration completed successfully!")
    except Exception as e:
        print(f"✗ Migration error: {e}")
        sys.exit(1)
    finally:
        cur.close()
        conn.close()

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Run AetherCMS migration against Supabase")
    parser.add_argument("--connection-string", required=True, help="PostgreSQL connection string from Supabase Dashboard → Settings → Database")
    args = parser.parse_args()
    
    sql_path = os.path.join(os.path.dirname(__file__), "supabase", "migrations", "20261117000001_initial_schema.sql")
    if not os.path.exists(sql_path):
        sql_path = os.path.join(os.path.dirname(__file__), "..", "supabase", "migrations", "20261117000001_initial_schema.sql")
    
    run_via_psycopg(args.connection_string, sql_path)
