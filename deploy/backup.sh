#!/usr/bin/env bash
# Daily database backup, keeps last 14 days
set -e
DIR=/opt/backups; mkdir -p $DIR
docker exec supabase-db pg_dump -U postgres -d postgres | gzip > $DIR/db-$(date +%F).sql.gz
find $DIR -name "db-*.sql.gz" -mtime +14 -delete
