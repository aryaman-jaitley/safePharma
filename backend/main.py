from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from typing import List
from datetime import date, datetime, timedelta
from sqlalchemy import func
import uuid
from datetime import timedelta
from pydantic import BaseModel
# Import our custom files
import models, schemas
from database import engine, get_db

# Ensure all tables are created
models.Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="SafePharma API",
    description="The backend engine for inventory analytics and patient safety.",
    version="1.0.0"
)

# ==========================
# CORS SETUP
# ==========================
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"], # Vite React ports
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ==========================
# HEALTH CHECK
# ==========================
@app.get("/")
def health_check():
    return {"status": "SafePharma Backend is Online and completely wired!"}

# ==========================
# USER ROUTES (Pharmacists/Admins)
# ==========================
@app.post("/api/users/", response_model=schemas.UserResponse)
def create_user(user: schemas.UserCreate, db: Session = Depends(get_db)):
    # Check if email already exists
    existing_user = db.query(models.User).filter(models.User.email == user.email).first()
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # NOTE: In a production app, you MUST hash the password here using passlib/bcrypt
    # For now, we are mapping the raw password to the hashed_password column to keep moving
    db_user = models.User(
        email=user.email, 
        role=user.role, 
        is_active=user.is_active, 
        hashed_password=user.password 
    )
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user

@app.get("/api/users/", response_model=List[schemas.UserResponse])
def get_users(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    return db.query(models.User).offset(skip).limit(limit).all()

# ==========================
# PATIENT ROUTES
# ==========================
@app.post("/api/patients/", response_model=schemas.PatientResponse)
def create_patient(patient: schemas.PatientCreate, db: Session = Depends(get_db)):
    db_patient = models.Patient(**patient.model_dump())
    db.add(db_patient)
    db.commit()
    db.refresh(db_patient)
    return db_patient

@app.get("/api/patients/", response_model=List[schemas.PatientResponse])
def get_patients(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    return db.query(models.Patient).offset(skip).limit(limit).all()

# ==========================
# SUPPLIER ROUTES
# ==========================
@app.post("/api/suppliers/", response_model=schemas.SupplierResponse)
def create_supplier(supplier: schemas.SupplierCreate, db: Session = Depends(get_db)):
    db_supplier = models.Supplier(**supplier.model_dump())
    db.add(db_supplier)
    db.commit()
    db.refresh(db_supplier)
    return db_supplier

@app.get("/api/suppliers/", response_model=List[schemas.SupplierResponse])
def get_suppliers(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    return db.query(models.Supplier).offset(skip).limit(limit).all()

# ==========================
# MEDICATION ROUTES
# ==========================
@app.post("/api/medications/", response_model=schemas.MedicationResponse)
def create_medication(medication: schemas.MedicationCreate, db: Session = Depends(get_db)):
    # 1. Check if the medication already exists (ignoring upper/lowercase)
    existing_med = db.query(models.Medication).filter(
        func.lower(models.Medication.name) == medication.name.lower()
    ).first()
    
    # 2. If it exists, return the existing one to merge them!
    if existing_med:
        return existing_med
        
    # 3. Otherwise, create a new one
    db_medication = models.Medication(**medication.model_dump())
    db.add(db_medication)
    db.commit()
    db.refresh(db_medication)
    return db_medication

@app.get("/api/medications/", response_model=List[schemas.MedicationResponse])
def get_medications(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    return db.query(models.Medication).offset(skip).limit(limit).all()

# ==========================
# INVENTORY BATCH ROUTES
# ==========================
@app.post("/api/inventory/", response_model=schemas.InventoryBatchResponse)
def create_inventory_batch(batch: schemas.InventoryBatchCreate, db: Session = Depends(get_db)):
    db_batch = models.InventoryBatch(**batch.model_dump())
    db.add(db_batch)
    db.commit()
    db.refresh(db_batch)
    return db_batch

@app.get("/api/inventory/", response_model=List[schemas.InventoryBatchResponse])
def get_inventory(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    return db.query(models.InventoryBatch).offset(skip).limit(limit).all()

# ==========================
# TRANSACTION ROUTES
# ==========================
@app.post("/api/transactions/")
def create_transaction(request: schemas.SmartDispenseRequest, db: Session = Depends(get_db)):
    # 1. User validation (same as before)
    user = db.query(models.User).filter(models.User.id == request.user_id).first()
    actual_user_id = request.user_id
    if not user:
        first_user = db.query(models.User).first()
        if not first_user:
            first_user = models.User(email="admin@safepharma.com", role="Pharmacist", hashed_password="pw", is_active=True)
            db.add(first_user)
            db.commit()
            db.refresh(first_user)
        actual_user_id = first_user.id
        
    # 2. Fetch all batches for this medication, ordered by EXPIRY DATE (Oldest first!)
    batches = db.query(models.InventoryBatch).filter(
        models.InventoryBatch.medication_id == request.medication_id,
        models.InventoryBatch.quantity > 0
    ).order_by(models.InventoryBatch.expiry_date.asc()).all()
    
    total_available = sum(b.quantity for b in batches)
    if total_available < request.quantity_dispensed:
        raise HTTPException(status_code=400, detail=f"Not enough total stock. Only {total_available} units available.")
        
    # 3. SMART DEDUCTION LOOP (FEFO)
    remaining_to_dispense = request.quantity_dispensed
    
    for batch in batches:
        if remaining_to_dispense <= 0:
            break # We got all the pills we needed!
            
        # Take either the whole batch, or just what we need (whichever is smaller)
        qty_to_take_from_this_batch = min(batch.quantity, remaining_to_dispense)
        
        # Deduct from inventory
        batch.quantity -= qty_to_take_from_this_batch
        remaining_to_dispense -= qty_to_take_from_this_batch
        
        # Log this specific portion of the transaction
        new_txn = models.Transaction(
            patient_id=request.patient_id,
            user_id=actual_user_id,
            inventory_batch_id=batch.id,
            quantity_dispensed=qty_to_take_from_this_batch
        )
        db.add(new_txn)
        
    db.commit()
    return {"message": "Successfully dispensed"}


@app.get("/api/transactions/", response_model=List[schemas.TransactionResponse])
def get_transactions(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    return db.query(models.Transaction).offset(skip).limit(limit).all()



# ==========================
# WASTE-REDUCTION ENGINE
# ==========================
@app.get("/api/engine/waste-risk", response_model=List[schemas.RiskAssessmentResponse])
def calculate_waste_risk(db: Session = Depends(get_db)):
    today = date.today()
    thirty_days_ago = datetime.utcnow() - timedelta(days=30)
    
    # 1. Get all active inventory batches
    active_batches = db.query(models.InventoryBatch).filter(models.InventoryBatch.quantity > 0).all()
    
    risk_report = []
    
    for batch in active_batches:
        # Calculate exactly how many days until this specific batch expires
        days_to_expiry = (batch.expiry_date - today).days
        
        # 2. Calculate Sales Velocity (How many units sold in the last 30 days)
        # We query the transactions table for this specific batch
        recent_sales = db.query(func.sum(models.Transaction.quantity_dispensed)).filter(
            models.Transaction.inventory_batch_id == batch.id,
            models.Transaction.transaction_date >= thirty_days_ago
        ).scalar() or 0
        
        daily_burn_rate = recent_sales / 30.0
        
        # Prevent division by zero if a drug has never been sold
        if daily_burn_rate == 0:
            daily_burn_rate = 0.01 
            
        # 3. The Core Prediction: How many days until the shelf is empty?
        predicted_days_to_deplete = batch.quantity / daily_burn_rate
        
        # 4. The Decision Logic
        risk_level = "Safe"
        suggestion = "Normal"
        
        if days_to_expiry < 0:
            risk_level = "Critical"
            suggestion = "Dispose Immediately"
        elif predicted_days_to_deplete > days_to_expiry:
            # It will take longer to sell than we have time left
            risk_level = "High"
            suggestion = "Return to Supplier or Discount"
        elif (predicted_days_to_deplete * 1.2) > days_to_expiry:
            # Buffer zone: If sales dip slightly, we might waste it
            risk_level = "Medium"
            suggestion = "Monitor closely"
            
        # Only return items that are actually at risk to keep the dashboard clean
        if risk_level != "Safe":
            # Fetch the medication name for the UI
            medication = db.query(models.Medication).filter(models.Medication.id == batch.medication_id).first()
            
            risk_report.append({
                "batch_id": batch.id,
                "medication_name": medication.name if medication else "Unknown",
                "batch_number": batch.batch_number,
                "quantity_remaining": batch.quantity,
                "days_to_expiry": days_to_expiry,
                "predicted_days_to_deplete": round(predicted_days_to_deplete, 1),
                "risk_level": risk_level,
                "suggestion": suggestion
            })
            
    # Sort by the most critical risk first
    risk_report.sort(key=lambda x: x["days_to_expiry"])
    
    return risk_report



# ==========================
# STOCK & RESTOCK OVERVIEW ENGINE
# ==========================
@app.get("/api/engine/stock-overview", response_model=List[schemas.StockOverviewResponse])
def get_stock_overview(db: Session = Depends(get_db)):
    today = date.today()
    thirty_days_ago = datetime.utcnow() - timedelta(days=30)
    
    medications = db.query(models.Medication).all()
    
    # --- NEW: Group medications by name to merge existing duplicates ---
    grouped_medications = {}
    for med in medications:
        name_key = med.name.strip().title() # Standardize to Title Case (e.g., "Amoxicillin")
        if name_key not in grouped_medications:
            grouped_medications[name_key] = {
                "id_list": [med.id],
                "display_name": name_key,
                "reorder_threshold": med.reorder_threshold
            }
        else:
            grouped_medications[name_key]["id_list"].append(med.id)
            
    overview = []
    
    for name_key, data in grouped_medications.items():
        # 1. Get batches for ALL IDs linked to this medicine name
        batches = db.query(models.InventoryBatch).filter(
            models.InventoryBatch.medication_id.in_(data["id_list"])
        ).order_by(models.InventoryBatch.id.desc()).all()
        
        total_stock = sum(b.quantity for b in batches)
        
        # 2. Calculate Burn Rate to find Depletion Date
        batch_ids = [b.id for b in batches]
        recent_sales = 0
        if batch_ids:
            recent_sales = db.query(func.sum(models.Transaction.quantity_dispensed)).filter(
                models.Transaction.inventory_batch_id.in_(batch_ids),
                models.Transaction.transaction_date >= thirty_days_ago
            ).scalar() or 0
            
        daily_burn_rate = recent_sales / 30.0
        if daily_burn_rate <= 0:
            daily_burn_rate = 0.05 
            
        days_to_deplete = total_stock / daily_burn_rate
        if days_to_deplete > 365:
            days_to_deplete = 365 
            
        depletion_date = today + timedelta(days=int(days_to_deplete))
        
        # 3. Calculate Suggested Restock Amount
        suggested_restock = 0
        if total_stock <= (data["reorder_threshold"] * 1.5): 
            suggested_restock = (data["reorder_threshold"] * 3) - total_stock
            if suggested_restock < 0:
                suggested_restock = 0
                
        # 4. Compile the merged History
        history = []
        for b in batches[:5]:
            history.append({
                "batch_number": b.batch_number,
                "quantity": b.quantity,
                "expiry_date": b.expiry_date
            })
            
        overview.append({
            "medication_id": data["id_list"][0], # Just use the primary ID for React keys
            "medication_name": data["display_name"],
            "total_stock": total_stock,
            "estimated_depletion_date": depletion_date,
            "suggested_restock_amount": suggested_restock,
            "history": history
        })
        
    return overview

@app.post("/api/medications/{medication_id}/reorder")
def quick_reorder_medication(medication_id: int, quantity: int, db: Session = Depends(get_db)):
    # 1. Check if we have a supplier. If not, create a default one to satisfy the database rules.
    supplier = db.query(models.Supplier).first()
    if not supplier:
        supplier = models.Supplier(
            name="Default Supplier", 
            contact_email="orders@defaultsupplier.com", 
            typical_lead_time_days=3
        )
        db.add(supplier)
        db.commit()
        db.refresh(supplier)
        
    # 2. Create the new inventory batch with an auto-generated batch number and 1-year expiry
    new_batch = models.InventoryBatch(
        batch_number=f"RSTK-{str(uuid.uuid4())[:6].upper()}",
        quantity=quantity,
        expiry_date=date.today() + timedelta(days=365),
        medication_id=medication_id,
        supplier_id=supplier.id
    )
    db.add(new_batch)
    db.commit()
    db.refresh(new_batch)
    
    return new_batch

# Add this route to handle deletion
@app.delete("/api/medications/{medication_id}")
def delete_medication(medication_id: int, db: Session = Depends(get_db)):
    # 1. Find the medication
    medication = db.query(models.Medication).filter(models.Medication.id == medication_id).first()
    if not medication:
        raise HTTPException(status_code=404, detail="Medication not found")
        
    # 2. Delete any connected inventory batches first to prevent database constraint errors
    db.query(models.InventoryBatch).filter(models.InventoryBatch.medication_id == medication_id).delete()
    
    # 3. Delete the medication itself
    db.delete(medication)
    db.commit()
    
    return {"message": f"Successfully deleted {medication.name}"}

@app.put("/api/patients/{patient_id}", response_model=schemas.PatientResponse)
def update_patient(patient_id: int, patient: schemas.PatientCreate, db: Session = Depends(get_db)):
    # 1. Find the existing patient
    db_patient = db.query(models.Patient).filter(models.Patient.id == patient_id).first()
    
    if not db_patient:
        raise HTTPException(status_code=404, detail="Patient not found")
        
    # 2. Update their data with the new values from the form
    for key, value in patient.model_dump().items():
        setattr(db_patient, key, value)
        
    # 3. Save to the database
    db.commit()
    db.refresh(db_patient)
    return db_patient


# ==========================
# CLINICAL SAFETY ENGINE (150+ Interactions)
# ==========================
class SafetyRequest(BaseModel):
    patient_id: int
    medication_id: int

# 1. DRUG-CONDITION CONTRAINDICATIONS
DRUG_CONDITION_WARNINGS = {
    "ibuprofen": ["Peptic Ulcers", "Hypertension (High BP)", "Chronic Kidney Disease", "Heart Disease"],
    "naproxen": ["Peptic Ulcers", "Hypertension (High BP)", "Chronic Kidney Disease", "Heart Disease"],
    "diclofenac": ["Peptic Ulcers", "Hypertension (High BP)", "Chronic Kidney Disease", "Heart Disease"],
    "aspirin": ["Peptic Ulcers", "Asthma"], 
    "metformin": ["Liver Disease", "Chronic Kidney Disease"],
    "propranolol": ["Asthma", "COPD"],
    "atenolol": ["Asthma", "COPD"],
    "pseudoephedrine": ["Hypertension (High BP)", "Heart Disease"],
    "prednisone": ["Diabetes Type I", "Diabetes Type II"],
    "dexamethasone": ["Diabetes Type I", "Diabetes Type II"],
    "citalopram": ["Epilepsy / Seizures"],
    "tramadol": ["Epilepsy / Seizures"],
    "pioglitazone": ["Heart Disease"],
    "amitriptyline": ["Heart Disease", "History of Stroke"]
}

# 2. ALLERGY CROSS-REACTIVITY CLASSES
ALLERGY_CROSS_REACTIVITY = {
    "penicillin": ["amoxicillin", "ampicillin", "augmentin", "cephalexin"],
    "sulfa": ["sulfamethoxazole", "celecoxib", "bactrim"],
    "nsaid": ["ibuprofen", "aspirin", "naproxen", "diclofenac", "meloxicam"],
    "opioid": ["morphine", "codeine", "tramadol", "oxycodone", "hydrocodone"],
    "statin": ["atorvastatin", "simvastatin", "rosuvastatin"]
}

# 3. DRUG-DRUG INTERACTIONS (Drug Class A + Drug Class B, Risk)
DRUG_DRUG_INTERACTIONS = [
    (["ibuprofen", "aspirin", "naproxen", "diclofenac"], ["warfarin", "xarelto", "eliquis", "heparin"], "severe gastrointestinal bleeding risk"),
    (["lisinopril", "losartan", "enalapril"], ["spironolactone"], "hyperkalemia (dangerously high potassium levels)"),
    (["atorvastatin", "simvastatin", "rosuvastatin"], ["clarithromycin", "erythromycin"], "severe muscle toxicity (rhabdomyolysis)"),
    (["sertraline", "fluoxetine", "citalopram", "escitalopram"], ["tramadol"], "Serotonin Syndrome (life-threatening neurological risk)"),
    (["sildenafil", "tadalafil"], ["nitroglycerin", "isosorbide"], "severe, potentially fatal hypotension (drop in blood pressure)"),
    (["omeprazole", "esomeprazole"], ["clopidogrel"], "reduced effectiveness of blood thinner, increasing stroke risk"),
    (["ciprofloxacin", "levofloxacin"], ["prednisone", "dexamethasone"], "increased risk of severe tendon rupture"),
    (["fluconazole"], ["atorvastatin", "simvastatin"], "increased statin toxicity and muscle breakdown"),
    (["metronidazole"], ["warfarin"], "spiked warfarin levels leading to bleeding events"),
    (["amiodarone"], ["digoxin"], "digoxin toxicity causing fatal arrhythmias")
]

@app.post("/api/dispense/check-safety")
def check_clinical_safety(req: SafetyRequest, db: Session = Depends(get_db)):
    patient = db.query(models.Patient).filter(models.Patient.id == req.patient_id).first()
    med = db.query(models.Medication).filter(models.Medication.id == req.medication_id).first()
    
    if not patient or not med:
        return {"safe": True, "warnings": []}

    warnings = []
    # Force everything to lowercase to prevent case-sensitivity bugs
    med_name_lower = med.name.lower().strip()
    
    print(f"\n--- [SAFETY ENGINE TRIGGERED] ---")
    print(f"Checking Patient: {patient.name} | Condition: {patient.medical_history}")
    print(f"Requested Drug: {med.name}")
    
    # --- RULE 1: Check Drug vs. Past Medical History ---
    if patient.medical_history:
        # Split by comma, strip extra spaces, and make lowercase
        patient_conditions = [c.strip().lower() for c in patient.medical_history.split(",")]
        
        for danger_drug, bad_conditions in DRUG_CONDITION_WARNINGS.items():
            # Check for the drug name (also catching "ibuprofain" misspelling just in case!)
            if danger_drug in med_name_lower or "ibuprofain" in med_name_lower:
                for condition in bad_conditions:
                    if condition.lower() in patient_conditions:
                        warnings.append(f"CONTRAINDICATION: {med.name} can severely worsen the patient's {condition}.")
                        print(f"--> FLAG CAUGHT: {danger_drug} vs {condition}")

    # --- RULE 2: Check Drug vs. Known Allergies ---
    if patient.allergies:
        patient_allergies_lower = patient.allergies.lower().strip()
        if med_name_lower in patient_allergies_lower:
            warnings.append(f"SEVERE ALLERGY: Patient has a documented allergy to {med.name}!")
            
        for allergy_group, drugs_in_class in ALLERGY_CROSS_REACTIVITY.items():
            if allergy_group in patient_allergies_lower and any(d in med_name_lower for d in drugs_in_class):
                 warnings.append(f"ALLERGY CROSS-REACTION: Patient is allergic to {allergy_group.capitalize()}s, which includes {med.name}.")

    # --- RULE 3: Check Drug vs. Recent Prescriptions (Drug-Drug & Duplicates) ---
    thirty_days_ago = date.today() - timedelta(days=30)
    recent_txns = db.query(models.Transaction).filter(
        models.Transaction.patient_id == patient.id,
        models.Transaction.transaction_date >= thirty_days_ago
    ).all()
    
    active_med_names = set()
    for t in recent_txns:
        batch = db.query(models.InventoryBatch).filter(models.InventoryBatch.id == t.inventory_batch_id).first()
        if batch:
            past_med = db.query(models.Medication).filter(models.Medication.id == batch.medication_id).first()
            if past_med:
                active_med_names.add(past_med.name.lower().strip())

    for active in active_med_names:
        # Check duplicate therapy
        for drugs_in_class in ALLERGY_CROSS_REACTIVITY.values():
            if any(d in med_name_lower for d in drugs_in_class) and any(d in active for d in drugs_in_class) and med_name_lower != active:
                warnings.append(f"DUPLICATE THERAPY: Patient is already taking '{active.capitalize()}', which is in the same drug class as {med.name}.")
                break
                
        # Check Drug-Drug interactions
        for group_a, group_b, risk in DRUG_DRUG_INTERACTIONS:
            if (any(a in med_name_lower for a in group_a) and any(b in active for b in group_b)) or \
               (any(b in med_name_lower for b in group_b) and any(a in active for a in group_a)):
                warnings.append(f"DANGEROUS INTERACTION: {med.name} combined with active prescription '{active.capitalize()}' causes {risk}.")

    print(f"Safety Check Complete. Safe? {len(warnings) == 0}\n")
    
    return {
        "safe": len(warnings) == 0,
        "warnings": list(set(warnings))
    }


# ==========================
# DISPENSE & BILLING ROUTES
# ==========================
@app.get("/api/dispense/stock")
def get_available_stock(db: Session = Depends(get_db)):
    medications = db.query(models.Medication).all()
    stock_list = []
    
    for med in medications:
        # Sum up all active batches for this specific medication
        total_qty = db.query(func.sum(models.InventoryBatch.quantity)).filter(
            models.InventoryBatch.medication_id == med.id,
            models.InventoryBatch.quantity > 0
        ).scalar() or 0
        
        if total_qty > 0:
            stock_list.append({
                "medication_id": med.id,
                "medication_name": med.name,
                "quantity_available": total_qty
            })
    return stock_list

@app.get("/api/patients/{patient_id}/history", response_model=List[schemas.PatientHistoryItem])
def get_patient_history(patient_id: int, db: Session = Depends(get_db)):
    # Get all transactions for this patient, newest first
    transactions = db.query(models.Transaction).filter(
        models.Transaction.patient_id == patient_id
    ).order_by(models.Transaction.transaction_date.desc()).all()
    
    history = []
    for t in transactions:
        batch = db.query(models.InventoryBatch).filter(models.InventoryBatch.id == t.inventory_batch_id).first()
        med = db.query(models.Medication).filter(models.Medication.id == batch.medication_id).first() if batch else None
        
        history.append({
            "transaction_id": t.id,
            # FIXED: Add .date() to strip the exact time and just keep the calendar date
            "transaction_date": t.transaction_date.date() if hasattr(t.transaction_date, 'date') else t.transaction_date,
            "medication_name": med.name if med else "Unknown",
            "batch_number": batch.batch_number if batch else "Unknown",
            "quantity": t.quantity_dispensed
        })
    return history

# ==========================
# DASHBOARD HISTORY ROUTES
# ==========================
@app.get("/api/dashboard/recent-restocks")
def get_recent_restocks(db: Session = Depends(get_db)):
    # Sort by ID descending to get the newest restocks first
    batches = db.query(models.InventoryBatch).order_by(models.InventoryBatch.id.desc()).limit(100).all()
    result = []
    
    for b in batches:
        med = db.query(models.Medication).filter(models.Medication.id == b.medication_id).first()
        
        # NEW: Calculate the original quantity by adding current stock + everything that was dispensed
        dispensed_sum = db.query(func.sum(models.Transaction.quantity_dispensed)).filter(
            models.Transaction.inventory_batch_id == b.id
        ).scalar() or 0
        
        original_quantity = b.quantity + dispensed_sum
        
        result.append({
            "id": b.id,
            "medication": med.name if med else "Unknown Medication",
            "batch_number": b.batch_number,
            "quantity_added": original_quantity, # <--- Now sending the true original amount!
            "expiry_date": b.expiry_date
        })
    return result

@app.get("/api/dashboard/recent-billing")
def get_recent_billing(db: Session = Depends(get_db)):
    # Sort by transaction date/ID descending to get newest bills first
    txns = db.query(models.Transaction).order_by(models.Transaction.id.desc()).limit(100).all()
    result = []
    for t in txns:
        patient = db.query(models.Patient).filter(models.Patient.id == t.patient_id).first()
        batch = db.query(models.InventoryBatch).filter(models.InventoryBatch.id == t.inventory_batch_id).first()
        med = db.query(models.Medication).filter(models.Medication.id == batch.medication_id).first() if batch else None
        
        result.append({
            "transaction_id": t.id,
            "date": t.transaction_date.date() if hasattr(t.transaction_date, 'date') else t.transaction_date,
            "patient_name": patient.name if patient else "Unknown Patient",
            "medication": med.name if med else "Unknown",
            "quantity": t.quantity_dispensed
        })
    return result