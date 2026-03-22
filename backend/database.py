from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker
import os
from dotenv import load_dotenv

# 1. Load the secrets from the .env file
load_dotenv()
SQLALCHEMY_DATABASE_URL = os.getenv("DATABASE_URL")

# 2. Create the Engine
engine = create_engine(SQLALCHEMY_DATABASE_URL)

# 3. Create the Session Factory
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# 4. Create the Base Blueprint
Base = declarative_base()

# 5. The Dependency Function
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()