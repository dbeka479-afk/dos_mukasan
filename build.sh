#!/usr/bin/env bash
# build.sh — Render запускает этот файл при каждом деплое
set -e  # остановить выполнение при любой ошибке

echo "=== Установка зависимостей ==="
pip install --upgrade pip
pip install -r requirements.txt

echo "=== Сбор статики ==="
python manage.py collectstatic --no-input --clear

echo "=== Применение миграций ==="
python manage.py migrate --no-input

echo "=== Готово ==="