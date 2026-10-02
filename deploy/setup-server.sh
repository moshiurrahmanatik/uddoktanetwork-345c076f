#!/usr/bin/env bash
# Ubuntu 22/24 VPS one-time setup
set -e
apt update && apt upgrade -y
apt install -y curl git nginx certbot python3-certbot-nginx ufw unzip
curl -fsSL https://get.docker.com | sh
curl -fsSL https://deb.nodesource.com/setup_22.x | bash - && apt install -y nodejs
curl -fsSL https://bun.sh/install | bash
npm i -g pm2
# 2GB swap (helps builds on small servers)
if [ ! -f /swapfile ]; then fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile && echo '/swapfile none swap sw 0 0' >> /etc/fstab; fi
ufw allow OpenSSH && ufw allow 'Nginx Full' && ufw --force enable
echo "সার্ভার প্রস্তুত ✔"
