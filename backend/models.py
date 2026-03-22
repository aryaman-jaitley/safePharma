from sqlalchemy import Column, Integer, String,Float ,Text, Date, ForeignKey, DateTime, Boolean
from sqlalchemy.orm import relationship
from datetime import datetime
from database import Base

class User(Base):
    """Staff operating the SafePharma system (Pharmacists, Admins)"""
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    role = Column(String, default="pharmacist") 
    is_active = Column(Boolean, default=True)

    # Relationships
    transactions = relationship("Transaction", back_populates="user")




class Patient(Base):
    __tablename__ = "patients"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True, nullable=False)
    age = Column(Integer, nullable=False)
    gender = Column(String, nullable=False)
    
    # Optional Clinical Data
    weight = Column(Float, nullable=True) # Stored in kg
    height = Column(Float, nullable=True) # Stored in cm
    medical_history = Column(String, nullable=True) # Stored as a comma-separated list
    allergies = Column(String, nullable=True)
    
    # Store the image directly as a Base64 string for simplicity
    profile_picture = Column(Text, nullable=True)
    transactions = relationship("Transaction", back_populates="patient")


class Supplier(Base):
    """Suppliers for the Auto-Restock tracking"""
    __tablename__ = "suppliers"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    contact_email = Column(String, nullable=False)
    typical_lead_time_days = Column(Integer, default=3) # Used for dynamic restock math

    # Relationships
    inventory_batches = relationship("InventoryBatch", back_populates="supplier")


class Medication(Base):
    """Master catalog of drugs"""
    __tablename__ = "medications"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True, nullable=False)
    dosage_form = Column(String) # e.g., Tablet, Liquid
    interaction_class = Column(String) # Critical for your Safety Interaction Check
    reorder_threshold = Column(Integer, default=20) # Baseline for Auto-Restock

    # Relationships
    batches = relationship("InventoryBatch", back_populates="medication")


class InventoryBatch(Base):
    """Specific physical stock for the Waste-Reduction Engine"""
    __tablename__ = "inventory_batches"

    id = Column(Integer, primary_key=True, index=True)
    medication_id = Column(Integer, ForeignKey("medications.id"))
    supplier_id = Column(Integer, ForeignKey("suppliers.id"))
    batch_number = Column(String, unique=True, index=True)
    quantity = Column(Integer, nullable=False)
    expiry_date = Column(Date, nullable=False) # Critical for Waste-Reduction AI
    
    # Relationships
    medication = relationship("Medication", back_populates="batches")
    supplier = relationship("Supplier", back_populates="inventory_batches")
    transactions = relationship("Transaction", back_populates="inventory_batch")


class Transaction(Base):
    """Record of dispensing medication to a patient"""
    __tablename__ = "transactions"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id"))
    user_id = Column(Integer, ForeignKey("users.id")) 
    inventory_batch_id = Column(Integer, ForeignKey("inventory_batches.id"))
    quantity_dispensed = Column(Integer, nullable=False)
    transaction_date = Column(DateTime, default=datetime.utcnow)

    # Relationships
    patient = relationship("Patient", back_populates="transactions")
    user = relationship("User", back_populates="transactions")
    inventory_batch = relationship("InventoryBatch", back_populates="transactions")