import pandas as pd
import random

# Seed for reproducibility
random.seed(42)

# Extended lists for each category
motifs_patient = {
    "Cardiovasculaire": [
        "Douleur thoracique aiguë radiative",
        "Arrêt cardio-respiratoire",
        "Palpitations cardiaques rapides",
        "Hypertension artérielle sévère (> 180/110)",
        "Syncope et vertiges",
        "Douleur thoracique atypique",
        "Arythmie cardiaque détectée"
    ],
    "Digestif": [
        "Douleur abdominale basse droite intense",
        "Hémorragie digestive haute (Vomissement de sang)",
        "Vomissements et déshydratation modérée",
        "Douleur épigastrique aiguë",
        "Diarrhée sévère avec déshydratation",
        "Constipation extrême avec douleur",
        "Appendicite suspecte"
    ],
    "Respiratoire": [
        "Toux persistante sans fièvre",
        "Difficulté respiratoire sévère (Détresse)",
        "Crise d'asthme modérée",
        "Dyspnée aiguë à l'effort",
        "Toux avec expectoration sanguinolente",
        "Wheezing et respiration sifflante",
        "Congestion nasale sévère"
    ],
    "Neurologique": [
        "Traumatisme crânien avec perte de connaissance",
        "Accident Vasculaire Cérébral suspecté (AVC)",
        "Convulsions en cours",
        "Migraines sévères et intractables",
        "Perte de conscience brève",
        "Tremblements et spasmes",
        "Céphalées avec raideur de la nuque"
    ],
    "Infectieux": [
        "Fièvre isolée chez un adulte (38.5°C)",
        "Fièvre haute persistante (> 39°C)",
        "Mal de gorge sévère avec fièvre",
        "Suspicion de méningite",
        "Infection urinaire avec fièvre",
        "Otite moyenne aiguë",
        "Conjonctivite purulente"
    ],
    "Traumatisme": [
        "Fracture ouverte de la jambe",
        "Brûlure thermique simple au bras",
        "Coupure superficielle au doigt (Sutures)",
        "Entorse de la cheville avec gonflement",
        "Fracture fermée du poignet",
        "Brûlure chimique cutanée",
        "Plaie pénétrante à l'abdomen",
        "Polytrauma suite à accident"
    ],
    "Dermatologique": [
        "Éruption cutanée généralisée",
        "Urticaire sévère et prurit intense",
        "Abcès cutané avec suppuration",
        "Ulcère de jambe non cicatrisant",
        "Psoriasis en crise",
        "Eczéma sévère du visage"
    ],
    "Immunologique": [
        "Réaction allergique avec gonflement du visage",
        "Choc anaphylactique suspecté",
        "Allergie médicamenteuse sévère",
        "Angioedème des voies aériennes"
    ],
    "Musculosquelettique": [
        "Douleur lombaire aiguë (Lumbago mécanique)",
        "Douleur au cou avec raideur",
        "Douleur articulaire généralisée",
        "Contracture musculaire sévère"
    ],
    "Psychiatrique / Toxicologie": [
        "Intoxication médicamenteuse volontaire",
        "Crise d'anxiété aiguë",
        "Comportement suicidaire",
        "Intoxication alcoolique sévère",
        "Consommation de substances illicites"
    ],
    "Administratif": [
        "Renouvellement d'ordonnance",
        "Certificat médical",
        "Consultation pour bilan général"
    ]
}

# Create expanded dataset
data = {
    "Code_ID": [],
    "Motif_Patient": [],
    "Catégorie_Médicale": [],
    "Niveau_Urgence": [],
    "Temps_Attente_Max_Cible": []
}

# Mapping of urgency and wait times
urgence_mapping = {
    "Cardiovasculaire": [("Critiques", "Immédiat"), ("⚡ Urgents", "< 15 min"), ("⚡ Urgents", "< 15 min")],
    "Neurologique": [("Critiques", "Immédiat"), ("⚡ Urgents", "< 15 min"), ("✅ Routiniers", "< 90 min")],
    "Respiratoire": [("Critiques", "Immédiat"), ("⚡ Urgents", "< 15 min"), ("✅ Routiniers", "< 90 min")],
    "Infectieux": [("✅ Routiniers", "< 120 min"), ("⚡ Urgents", "< 30 min"), ("✅ Routiniers", "< 90 min")],
    "Traumatisme": [("Critiques", "Immédiat"), ("⚡ Urgents", "< 30 min"), ("⚡ Urgents", "< 30 min")],
    "Digestif": [("Critiques", "Immédiat"), ("⚡ Urgents", "< 30 min"), ("✅ Routiniers", "< 120 min")],
    "Dermatologique": [("✅ Routiniers", "< 120 min"), ("⚡ Urgents", "< 30 min"), ("✅ Routiniers", "< 120 min")],
    "Immunologique": [("Critiques", "Immédiat"), ("⚡ Urgents", "< 15 min"), ("⚡ Urgents", "< 15 min")],
    "Musculosquelettique": [("✅ Routiniers", "< 90 min"), ("⚡ Urgents", "< 60 min"), ("✅ Routiniers", "< 120 min")],
    "Psychiatrique / Toxicologie": [("Critiques", "Immédiat"), ("⚡ Urgents", "< 30 min"), ("⚡ Urgents", "< 30 min")],
    "Administratif": [("✅ Routiniers", "< 120 min")]
}

# Generate 150 records
code_counter = 1
for categorie, motifs in motifs_patient.items():
    # Distribute records across categories (more realistic distribution)
    if categorie == "Administratif":
        num_records = 8
    elif categorie in ["Cardiovasculaire", "Neurologique", "Respiratoire"]:
        num_records = 18
    elif categorie in ["Infectieux", "Traumatisme", "Psychiatrique / Toxicologie"]:
        num_records = 16
    else:
        num_records = 12
    
    for _ in range(num_records):
        motif = random.choice(motifs)
        urgence, temps = random.choice(urgence_mapping[categorie])
        
        data["Code_ID"].append(f"ER-{code_counter:04d}")
        data["Motif_Patient"].append(motif)
        data["Catégorie_Médicale"].append(categorie)
        data["Niveau_Urgence"].append(urgence)
        data["Temps_Attente_Max_Cible"].append(temps)
        
        code_counter += 1

# Create DataFrame and shuffle
df = pd.DataFrame(data)
df = df.sample(frac=1).reset_index(drop=True)

# Save to CSV
df.to_csv("urgences_dataset_expanded.csv", index=False, encoding="utf-8")

print(f"✅ Fichier 'urgences_dataset_expanded.csv' créé avec succès !")
print(f"📊 Total de records: {len(df)}")
print(f"\n📈 Distribution par catégorie:")
print(df["Catégorie_Médicale"].value_counts().sort_index())
print(f"\n⚡ Distribution par urgence:")
print(df["Niveau_Urgence"].value_counts())
print(f"\n⏱️  Distribution des temps d'attente:")
print(df["Temps_Attente_Max_Cible"].value_counts().sort_index())
