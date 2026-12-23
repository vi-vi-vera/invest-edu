import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
DB_PATH = Path(os.environ.get("INVEST_EDU_DB_PATH", str(DATA_DIR / "invest-edu.sqlite")))

API_PORT = 5181
SESSION_COOKIE_NAME = "invest_edu_session"
