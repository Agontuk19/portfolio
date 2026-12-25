"""Entry point for Vercel, which loads a module-level application instead of calling a factory."""

from portfolio_api.main import create_app

app = create_app()
