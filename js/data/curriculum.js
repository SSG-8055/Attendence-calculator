// B.Tech subject templates, branch-wise and semester-wise.
//
// These follow the core courses that Indian B.Tech programmes (IITs, NITs,
// IIITs, AICTE model curriculum) teach in each year. Course names, codes,
// order and electives change from institute to institute and from batch to
// batch, so the app always lets the student tick, rename, add and remove
// subjects to match their own timetable. Nothing here is shown as an official
// list of any one college.
//
// Each subject: [name, kind, credits]. kind: "T" theory, "L" lab, "P" project/practical, "U" tutorial.

const T = (name, credits = 3) => [name, "T", credits];
const L = (name, credits = 1) => [name, "L", credits];
const P = (name, credits = 2) => [name, "P", credits];

// ---------- First year ----------
const FIRST_YEAR = {
  common: {
    1: [
      T("Engineering Mathematics I (Calculus & Linear Algebra)", 4), T("Engineering Physics", 4),
      T("Programming for Problem Solving (C)", 3), T("Basic Electrical Engineering", 3),
      T("Engineering Graphics & Design", 3), T("Communication Skills / English", 2),
      L("Engineering Physics Lab"), L("Programming Lab"), L("Basic Electrical Lab"),
      L("Workshop / Manufacturing Practice", 2), T("Induction / NSS / NCC / Sports", 0),
    ],
    2: [
      T("Engineering Mathematics II (ODE, Multivariable & Complex)", 4), T("Engineering Chemistry", 4),
      T("Engineering Mechanics", 3), T("Basic Electronics Engineering", 3),
      T("Data Structures / Object Oriented Programming", 3), T("Environmental Science", 2),
      L("Engineering Chemistry Lab"), L("Basic Electronics Lab"), L("Data Structures / OOP Lab"),
      L("Engineering Drawing / CAD Lab"),
    ],
  },
  bits: {
    1: [
      T("General Chemistry", 3), T("General Mathematics I (Calculus)", 3), T("Thermodynamics", 3),
      T("Computer Programming", 4), T("Mechanics, Oscillations & Waves", 3), T("Technical Report Writing", 2),
      L("General Chemistry Lab"), L("Physics Laboratory"), T("Biology Laboratory / General Biology", 3),
    ],
    2: [
      T("Mathematics II (Linear Algebra & Complex Variables)", 3), T("Probability & Statistics", 3),
      T("Electrical Sciences", 3), T("Workshop Practice", 2), T("Engineering Graphics", 2),
      T("Principles of Economics / Management", 3), T("Electromagnetic Theory / Modern Physics", 3),
      L("Electrical Sciences Lab"),
    ],
  },
};

// ---------- Branch-specific: semesters 3–8 ----------
const BRANCHES = {
  CSE: {
    name: "Computer Science & Engineering",
    3: [T("Discrete Mathematics", 4), T("Data Structures & Algorithms", 4), T("Digital Logic Design", 3), T("Object Oriented Programming", 3), T("Probability & Statistics", 3), T("Economics / HSS Elective", 3), L("DSA Lab"), L("Digital Logic Lab"), L("OOP Lab")],
    4: [T("Design & Analysis of Algorithms", 4), T("Computer Organization & Architecture", 4), T("Theory of Computation", 3), T("Database Management Systems", 4), T("Operating Systems", 4), T("Linear Algebra / Optimization", 3), L("DBMS Lab"), L("Operating Systems Lab")],
    5: [T("Computer Networks", 4), T("Compiler Design", 4), T("Software Engineering", 3), T("Artificial Intelligence", 3), T("Professional Elective I", 3), T("Open Elective I", 3), L("Computer Networks Lab"), L("Compiler Lab")],
    6: [T("Machine Learning", 4), T("Information Security / Cryptography", 3), T("Distributed Systems", 3), T("Professional Elective II", 3), T("Professional Elective III", 3), T("Open Elective II", 3), L("Machine Learning Lab"), P("Mini Project", 2)],
    7: [T("Cloud Computing / Big Data", 3), T("Professional Elective IV", 3), T("Professional Elective V", 3), T("Open Elective III", 3), P("Summer Internship / Training Evaluation", 2), P("Major Project Phase I", 4), T("Seminar", 1)],
    8: [T("Professional Elective VI", 3), T("Open Elective IV", 3), T("Professional Ethics / HSS", 2), P("Major Project Phase II", 8)],
  },
  IT: {
    name: "Information Technology",
    3: [T("Discrete Structures", 4), T("Data Structures", 4), T("Digital Electronics", 3), T("Object Oriented Programming (Java)", 3), T("Probability & Statistics", 3), L("Data Structures Lab"), L("Java Lab"), L("Digital Electronics Lab")],
    4: [T("Algorithms", 4), T("Computer Architecture", 3), T("Database Systems", 4), T("Operating Systems", 4), T("Web Technologies", 3), T("Formal Languages & Automata", 3), L("DBMS Lab"), L("Web Technologies Lab")],
    5: [T("Computer Networks", 4), T("Software Engineering", 3), T("Data Mining & Warehousing", 3), T("Artificial Intelligence", 3), T("Professional Elective I", 3), L("Networks Lab"), L("Software Engineering Lab")],
    6: [T("Machine Learning", 4), T("Information & Network Security", 3), T("Mobile Application Development", 3), T("Cloud Computing", 3), T("Professional Elective II", 3), T("Open Elective I", 3), P("Mini Project", 2)],
    7: [T("Internet of Things", 3), T("Professional Elective III", 3), T("Professional Elective IV", 3), T("Open Elective II", 3), P("Internship Evaluation", 2), P("Major Project Phase I", 4)],
    8: [T("Professional Elective V", 3), T("Open Elective III", 3), P("Major Project Phase II", 8)],
  },
  AIDS: {
    name: "Artificial Intelligence & Data Science / AI & ML",
    3: [T("Discrete Mathematics", 4), T("Data Structures & Algorithms", 4), T("Probability & Statistics for Data Science", 4), T("Digital Logic & Computer Organization", 3), T("Python for Data Science", 3), L("DSA Lab"), L("Python Lab")],
    4: [T("Design & Analysis of Algorithms", 4), T("Database Management Systems", 4), T("Operating Systems", 3), T("Linear Algebra & Optimization", 4), T("Foundations of Artificial Intelligence", 3), L("DBMS Lab"), L("AI Lab")],
    5: [T("Machine Learning", 4), T("Computer Networks", 3), T("Data Visualization & Analytics", 3), T("Big Data Technologies", 3), T("Professional Elective I", 3), L("Machine Learning Lab"), L("Big Data Lab")],
    6: [T("Deep Learning", 4), T("Natural Language Processing", 3), T("Computer Vision", 3), T("Professional Elective II", 3), T("Open Elective I", 3), L("Deep Learning Lab"), P("Mini Project", 2)],
    7: [T("Reinforcement Learning / Generative AI", 3), T("AI Ethics & Responsible AI", 2), T("Professional Elective III", 3), T("Open Elective II", 3), P("Internship Evaluation", 2), P("Major Project Phase I", 4)],
    8: [T("Professional Elective IV", 3), T("Open Elective III", 3), P("Major Project Phase II", 8)],
  },
  MNC: {
    name: "Mathematics & Computing",
    3: [T("Real Analysis", 4), T("Discrete Mathematics", 4), T("Data Structures & Algorithms", 4), T("Probability Theory", 4), T("Linear Algebra", 4), L("DSA Lab")],
    4: [T("Abstract Algebra", 4), T("Numerical Methods", 4), T("Database Management Systems", 3), T("Operating Systems", 3), T("Statistical Inference", 4), L("Numerical Methods Lab")],
    5: [T("Complex Analysis", 3), T("Optimization Techniques", 4), T("Theory of Computation", 3), T("Stochastic Processes", 3), T("Design & Analysis of Algorithms", 4), L("Algorithms Lab")],
    6: [T("Partial Differential Equations", 3), T("Machine Learning", 4), T("Financial Mathematics", 3), T("Computer Networks", 3), T("Department Elective I", 3), L("Machine Learning Lab")],
    7: [T("Functional Analysis / Topology", 3), T("Department Elective II", 3), T("Department Elective III", 3), T("Open Elective I", 3), P("Project Phase I", 4)],
    8: [T("Department Elective IV", 3), T("Open Elective II", 3), P("Project Phase II", 8)],
  },
  ECE: {
    name: "Electronics & Communication Engineering",
    3: [T("Network Theory", 4), T("Electronic Devices", 4), T("Digital System Design", 3), T("Signals & Systems", 4), T("Mathematics III (Transforms & Probability)", 3), L("Electronic Devices Lab"), L("Digital Systems Lab")],
    4: [T("Analog Circuits", 4), T("Analog Communication", 3), T("Electromagnetic Waves", 4), T("Microprocessors & Microcontrollers", 3), T("Control Systems", 3), L("Analog Circuits Lab"), L("Microprocessor Lab")],
    5: [T("Digital Communication", 4), T("Digital Signal Processing", 4), T("Linear Integrated Circuits", 3), T("VLSI Design", 3), T("Professional Elective I", 3), L("DSP Lab"), L("Communication Lab")],
    6: [T("Antennas & Wave Propagation", 3), T("Computer Networks", 3), T("Embedded Systems", 3), T("Microwave Engineering", 3), T("Professional Elective II", 3), T("Open Elective I", 3), L("VLSI / Embedded Lab"), P("Mini Project", 2)],
    7: [T("Wireless & Mobile Communication", 3), T("Optical Communication", 3), T("Professional Elective III", 3), T("Open Elective II", 3), P("Internship Evaluation", 2), P("Major Project Phase I", 4)],
    8: [T("Professional Elective IV", 3), T("Open Elective III", 3), P("Major Project Phase II", 8)],
  },
  EE: {
    name: "Electrical Engineering / EEE",
    3: [T("Electrical Circuit Analysis", 4), T("Analog Electronics", 4), T("Electrical Machines I", 4), T("Electromagnetic Fields", 3), T("Mathematics III", 3), L("Circuits Lab"), L("Electrical Machines Lab I")],
    4: [T("Digital Electronics", 3), T("Electrical Machines II", 4), T("Signals & Systems", 3), T("Power Systems I", 4), T("Electrical Measurements & Instrumentation", 3), L("Electrical Machines Lab II"), L("Measurements Lab")],
    5: [T("Control Systems", 4), T("Power Electronics", 4), T("Power Systems II", 4), T("Microprocessors & Microcontrollers", 3), T("Professional Elective I", 3), L("Control Systems Lab"), L("Power Electronics Lab")],
    6: [T("Power System Protection & Switchgear", 3), T("Electric Drives", 3), T("Digital Signal Processing", 3), T("Professional Elective II", 3), T("Open Elective I", 3), L("Power Systems Lab"), P("Mini Project", 2)],
    7: [T("Renewable Energy Systems", 3), T("High Voltage Engineering", 3), T("Professional Elective III", 3), T("Open Elective II", 3), P("Internship Evaluation", 2), P("Major Project Phase I", 4)],
    8: [T("Professional Elective IV", 3), T("Open Elective III", 3), P("Major Project Phase II", 8)],
  },
  ME: {
    name: "Mechanical Engineering",
    3: [T("Engineering Thermodynamics", 4), T("Strength of Materials / Solid Mechanics", 4), T("Materials Science & Metallurgy", 3), T("Manufacturing Processes I", 3), T("Mathematics III", 3), L("Strength of Materials Lab"), L("Machine Drawing Lab")],
    4: [T("Fluid Mechanics", 4), T("Theory of Machines / Kinematics", 4), T("Applied Thermodynamics", 3), T("Manufacturing Processes II", 3), T("Engineering Metrology & Measurements", 3), L("Fluid Mechanics Lab"), L("Manufacturing Lab")],
    5: [T("Heat & Mass Transfer", 4), T("Design of Machine Elements", 4), T("Dynamics of Machinery", 3), T("Fluid Machinery", 3), T("Professional Elective I", 3), L("Heat Transfer Lab"), L("Dynamics Lab")],
    6: [T("IC Engines / Refrigeration & Air Conditioning", 3), T("CAD/CAM", 3), T("Industrial Engineering & Operations Research", 3), T("Professional Elective II", 3), T("Open Elective I", 3), L("CAD/CAM Lab"), P("Mini Project", 2)],
    7: [T("Finite Element Methods", 3), T("Mechatronics / Robotics", 3), T("Professional Elective III", 3), T("Open Elective II", 3), P("Internship Evaluation", 2), P("Major Project Phase I", 4)],
    8: [T("Professional Elective IV", 3), T("Open Elective III", 3), P("Major Project Phase II", 8)],
  },
  CE: {
    name: "Civil Engineering",
    3: [T("Solid Mechanics", 4), T("Surveying", 3), T("Building Materials & Construction", 3), T("Fluid Mechanics", 4), T("Engineering Geology", 3), T("Mathematics III", 3), L("Surveying Lab"), L("Fluid Mechanics Lab")],
    4: [T("Structural Analysis I", 4), T("Geotechnical Engineering I (Soil Mechanics)", 4), T("Hydraulics & Hydraulic Machines", 3), T("Concrete Technology", 3), T("Transportation Engineering I", 3), L("Soil Mechanics Lab"), L("Concrete Lab")],
    5: [T("Structural Analysis II", 4), T("Design of Reinforced Concrete Structures", 4), T("Environmental Engineering I", 3), T("Hydrology & Water Resources", 3), T("Transportation Engineering II", 3), L("Environmental Engg Lab"), L("Highway Lab")],
    6: [T("Design of Steel Structures", 4), T("Geotechnical Engineering II (Foundations)", 3), T("Environmental Engineering II", 3), T("Estimation, Costing & Valuation", 3), T("Professional Elective I", 3), T("Open Elective I", 3), L("CAD in Civil Lab")],
    7: [T("Construction Management", 3), T("Irrigation Engineering", 3), T("Professional Elective II", 3), T("Open Elective II", 3), P("Internship / Survey Camp Evaluation", 2), P("Major Project Phase I", 4)],
    8: [T("Professional Elective III", 3), T("Open Elective III", 3), P("Major Project Phase II", 8)],
  },
  CHE: {
    name: "Chemical Engineering",
    3: [T("Chemical Process Calculations", 4), T("Fluid Mechanics", 4), T("Chemical Engineering Thermodynamics I", 3), T("Organic / Physical Chemistry", 3), T("Mathematics III", 3), L("Fluid Mechanics Lab"), L("Chemistry Lab")],
    4: [T("Heat Transfer", 4), T("Mechanical Operations", 3), T("Chemical Engineering Thermodynamics II", 3), T("Process Instrumentation", 3), T("Numerical Methods", 3), L("Heat Transfer Lab"), L("Mechanical Operations Lab")],
    5: [T("Mass Transfer I", 4), T("Chemical Reaction Engineering I", 4), T("Process Equipment Design", 3), T("Professional Elective I", 3), L("Mass Transfer Lab"), L("Reaction Engineering Lab")],
    6: [T("Mass Transfer II", 4), T("Chemical Reaction Engineering II", 3), T("Process Dynamics & Control", 4), T("Transport Phenomena", 3), T("Open Elective I", 3), L("Process Control Lab"), P("Mini Project", 2)],
    7: [T("Plant Design & Economics", 3), T("Process Safety & Hazards", 3), T("Professional Elective II", 3), T("Open Elective II", 3), P("Internship Evaluation", 2), P("Major Project Phase I", 4)],
    8: [T("Professional Elective III", 3), T("Open Elective III", 3), P("Major Project Phase II", 8)],
  },
  MME: {
    name: "Metallurgical & Materials Engineering",
    3: [T("Physical Metallurgy", 4), T("Thermodynamics of Materials", 4), T("Mineral Processing", 3), T("Crystallography & Structure of Materials", 3), T("Mathematics III", 3), L("Metallography Lab")],
    4: [T("Transport Phenomena in Materials", 3), T("Phase Transformations", 4), T("Mechanical Behaviour of Materials", 4), T("Iron Making", 3), T("Materials Characterization", 3), L("Mechanical Testing Lab")],
    5: [T("Steel Making", 3), T("Heat Treatment", 3), T("Foundry / Casting Technology", 3), T("Corrosion & Degradation", 3), T("Professional Elective I", 3), L("Heat Treatment Lab")],
    6: [T("Metal Forming", 3), T("Non-Ferrous Extractive Metallurgy", 3), T("Ceramics & Composites", 3), T("Professional Elective II", 3), T("Open Elective I", 3), L("Characterization Lab")],
    7: [T("Welding & Joining", 3), T("Professional Elective III", 3), T("Open Elective II", 3), P("Internship Evaluation", 2), P("Major Project Phase I", 4)],
    8: [T("Professional Elective IV", 3), T("Open Elective III", 3), P("Major Project Phase II", 8)],
  },
  AE: {
    name: "Aerospace Engineering",
    3: [T("Introduction to Aerospace Engineering", 3), T("Fluid Mechanics", 4), T("Solid Mechanics", 4), T("Thermodynamics", 3), T("Mathematics III", 3), L("Fluid Mechanics Lab")],
    4: [T("Aerodynamics I", 4), T("Aircraft Structures I", 4), T("Flight Mechanics I", 3), T("Aerospace Materials", 3), T("Numerical Methods", 3), L("Aerodynamics Lab")],
    5: [T("Aerodynamics II (Compressible Flow)", 4), T("Aircraft Structures II", 3), T("Aerospace Propulsion I", 4), T("Flight Mechanics II (Stability & Control)", 3), L("Structures Lab"), L("Propulsion Lab")],
    6: [T("Aerospace Propulsion II (Rockets)", 3), T("Space Dynamics / Orbital Mechanics", 3), T("Aircraft Design", 3), T("Professional Elective I", 3), T("Open Elective I", 3), L("Flight Lab")],
    7: [T("Avionics / Control Systems", 3), T("Professional Elective II", 3), T("Open Elective II", 3), P("Internship Evaluation", 2), P("Major Project Phase I", 4)],
    8: [T("Professional Elective III", 3), T("Open Elective III", 3), P("Major Project Phase II", 8)],
  },
  BT: {
    name: "Biotechnology / Biosciences & Bioengineering",
    3: [T("Biochemistry", 4), T("Cell Biology", 3), T("Microbiology", 3), T("Genetics", 3), T("Mathematics III / Biostatistics", 3), L("Biochemistry Lab"), L("Microbiology Lab")],
    4: [T("Molecular Biology", 4), T("Bioprocess Engineering I", 3), T("Immunology", 3), T("Enzyme Technology", 3), T("Bioinformatics", 3), L("Molecular Biology Lab"), L("Bioinformatics Lab")],
    5: [T("Genetic Engineering / rDNA Technology", 4), T("Bioprocess Engineering II", 3), T("Bioseparation / Downstream Processing", 3), T("Professional Elective I", 3), L("Genetic Engineering Lab")],
    6: [T("Plant & Animal Biotechnology", 3), T("Biomaterials / Biomedical Engineering", 3), T("Professional Elective II", 3), T("Open Elective I", 3), L("Bioprocess Lab"), P("Mini Project", 2)],
    7: [T("Bioethics, IPR & Biosafety", 2), T("Professional Elective III", 3), T("Open Elective II", 3), P("Internship Evaluation", 2), P("Major Project Phase I", 4)],
    8: [T("Professional Elective IV", 3), T("Open Elective III", 3), P("Major Project Phase II", 8)],
  },
  EP: {
    name: "Engineering Physics",
    3: [T("Classical Mechanics", 4), T("Mathematical Physics", 4), T("Electronics I", 3), T("Electromagnetic Theory", 4), L("Electronics Lab"), L("Physics Lab III")],
    4: [T("Quantum Mechanics I", 4), T("Statistical Mechanics", 4), T("Optics & Photonics", 3), T("Electronics II", 3), L("Optics Lab")],
    5: [T("Quantum Mechanics II", 3), T("Solid State Physics", 4), T("Nuclear & Particle Physics", 3), T("Computational Physics", 3), L("Computational Physics Lab")],
    6: [T("Semiconductor Devices", 3), T("Lasers", 3), T("Department Elective I", 3), T("Open Elective I", 3), L("Advanced Physics Lab")],
    7: [T("Department Elective II", 3), T("Department Elective III", 3), T("Open Elective II", 3), P("Project Phase I", 4)],
    8: [T("Department Elective IV", 3), T("Open Elective III", 3), P("Project Phase II", 8)],
  },
  IN: {
    name: "Instrumentation & Control Engineering",
    3: [T("Electrical Circuits", 4), T("Electronic Devices & Circuits", 4), T("Sensors & Transducers", 3), T("Digital Electronics", 3), T("Mathematics III", 3), L("Transducers Lab"), L("Electronics Lab")],
    4: [T("Control Systems", 4), T("Electronic Instrumentation", 3), T("Signals & Systems", 3), T("Microprocessors", 3), T("Process Control I", 3), L("Control Lab")],
    5: [T("Industrial Instrumentation", 3), T("Digital Signal Processing", 3), T("Process Control II", 3), T("PLC & SCADA", 3), T("Professional Elective I", 3), L("PLC Lab")],
    6: [T("Biomedical Instrumentation", 3), T("Analytical Instrumentation", 3), T("Professional Elective II", 3), T("Open Elective I", 3), L("Process Control Lab"), P("Mini Project", 2)],
    7: [T("Robotics & Automation", 3), T("Professional Elective III", 3), T("Open Elective II", 3), P("Internship Evaluation", 2), P("Major Project Phase I", 4)],
    8: [T("Professional Elective IV", 3), T("Open Elective III", 3), P("Major Project Phase II", 8)],
  },
  PIE: {
    name: "Production & Industrial Engineering",
    3: [T("Engineering Thermodynamics", 3), T("Mechanics of Solids", 4), T("Materials & Metallurgy", 3), T("Casting & Welding", 3), T("Mathematics III", 3), L("Production Lab I")],
    4: [T("Metal Cutting & Machine Tools", 4), T("Kinematics & Dynamics of Machines", 3), T("Operations Research", 4), T("Metrology & Quality Control", 3), L("Machine Tools Lab")],
    5: [T("Production Planning & Control", 3), T("Work Study & Ergonomics", 3), T("CAD/CAM", 3), T("Design of Machine Elements", 3), L("CAD/CAM Lab")],
    6: [T("Supply Chain Management", 3), T("Total Quality Management", 3), T("Professional Elective I", 3), T("Open Elective I", 3), L("Industrial Engg Lab"), P("Mini Project", 2)],
    7: [T("Flexible Manufacturing Systems", 3), T("Professional Elective II", 3), T("Open Elective II", 3), P("Internship Evaluation", 2), P("Major Project Phase I", 4)],
    8: [T("Professional Elective III", 3), T("Open Elective III", 3), P("Major Project Phase II", 8)],
  },
  MIN: {
    name: "Mining Engineering",
    3: [T("Mining Geology", 3), T("Introduction to Mining", 3), T("Mechanics of Solids", 4), T("Mine Surveying I", 3), T("Mathematics III", 3), L("Geology Lab"), L("Surveying Lab")],
    4: [T("Surface Mining", 4), T("Rock Mechanics", 4), T("Mine Surveying II", 3), T("Mine Machinery I", 3), L("Rock Mechanics Lab")],
    5: [T("Underground Coal Mining", 4), T("Mine Ventilation", 4), T("Mine Machinery II", 3), T("Professional Elective I", 3), L("Ventilation Lab")],
    6: [T("Underground Metal Mining", 3), T("Mine Legislation & Safety", 3), T("Mineral Processing", 3), T("Open Elective I", 3), L("Mine Planning Lab")],
    7: [T("Mine Planning & Design", 3), T("Mine Environment", 3), T("Professional Elective II", 3), P("Practical Training Evaluation", 2), P("Major Project Phase I", 4)],
    8: [T("Professional Elective III", 3), T("Open Elective II", 3), P("Major Project Phase II", 8)],
  },
};

export const BRANCH_LIST = Object.entries(BRANCHES).map(([id, b]) => ({ id, name: b.name }));

export function getSubjects(branchId, semester, scheme = "common") {
  const sem = Number(semester);
  let raw;
  if (sem <= 2) raw = (FIRST_YEAR[scheme] || FIRST_YEAR.common)[sem];
  else raw = (BRANCHES[branchId] || BRANCHES.CSE)[sem] || [];
  return raw.map(([name, kind, credits]) => ({ name, kind, credits }));
}

export const KIND_LABEL = { T: "Theory", L: "Lab", P: "Project", U: "Tutorial", E: "Elective" };
