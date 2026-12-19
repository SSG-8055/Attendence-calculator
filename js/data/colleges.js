// College directory. `scheme` picks the first-year template in curriculum.js.
// Attendance rules differ between institutes and even between departments, so
// every college starts at 75% and the student can change it in Settings.
// Always confirm the exact rule in your institute's academic handbook.

const IITS = [
  ["IIT Bombay", "Maharashtra"], ["IIT Delhi", "Delhi"], ["IIT Madras", "Tamil Nadu"],
  ["IIT Kanpur", "Uttar Pradesh"], ["IIT Kharagpur", "West Bengal"], ["IIT Roorkee", "Uttarakhand"],
  ["IIT Guwahati", "Assam"], ["IIT Hyderabad", "Telangana"], ["IIT (BHU) Varanasi", "Uttar Pradesh"],
  ["IIT (ISM) Dhanbad", "Jharkhand"], ["IIT Indore", "Madhya Pradesh"], ["IIT Ropar", "Punjab"],
  ["IIT Gandhinagar", "Gujarat"], ["IIT Patna", "Bihar"], ["IIT Bhubaneswar", "Odisha"],
  ["IIT Mandi", "Himachal Pradesh"], ["IIT Jodhpur", "Rajasthan"], ["IIT Tirupati", "Andhra Pradesh"],
  ["IIT Palakkad", "Kerala"], ["IIT Bhilai", "Chhattisgarh"], ["IIT Goa", "Goa"],
  ["IIT Jammu", "Jammu & Kashmir"], ["IIT Dharwad", "Karnataka"],
];

const NITS = [
  ["NIT Tiruchirappalli", "Tamil Nadu"], ["NIT Karnataka, Surathkal", "Karnataka"], ["NIT Rourkela", "Odisha"],
  ["NIT Warangal", "Telangana"], ["NIT Calicut", "Kerala"], ["MNNIT Allahabad", "Uttar Pradesh"],
  ["VNIT Nagpur", "Maharashtra"], ["MNIT Jaipur", "Rajasthan"], ["SVNIT Surat", "Gujarat"],
  ["NIT Kurukshetra", "Haryana"], ["MANIT Bhopal", "Madhya Pradesh"], ["NIT Durgapur", "West Bengal"],
  ["NIT Silchar", "Assam"], ["NIT Hamirpur", "Himachal Pradesh"], ["NIT Jamshedpur", "Jharkhand"],
  ["NIT Patna", "Bihar"], ["NIT Raipur", "Chhattisgarh"], ["NIT Srinagar", "Jammu & Kashmir"],
  ["Dr B R Ambedkar NIT Jalandhar", "Punjab"], ["NIT Agartala", "Tripura"], ["NIT Delhi", "Delhi"],
  ["NIT Goa", "Goa"], ["NIT Puducherry", "Puducherry"], ["NIT Meghalaya", "Meghalaya"],
  ["NIT Manipur", "Manipur"], ["NIT Mizoram", "Mizoram"], ["NIT Nagaland", "Nagaland"],
  ["NIT Sikkim", "Sikkim"], ["NIT Arunachal Pradesh", "Arunachal Pradesh"], ["NIT Uttarakhand", "Uttarakhand"],
  ["NIT Andhra Pradesh", "Andhra Pradesh"],
];

const IIITS = [
  ["IIIT Hyderabad", "Telangana"], ["IIIT Delhi", "Delhi"], ["IIIT Bangalore", "Karnataka"],
  ["IIIT Allahabad", "Uttar Pradesh"], ["ABV-IIITM Gwalior", "Madhya Pradesh"],
  ["IIITDM Jabalpur", "Madhya Pradesh"], ["IIITDM Kancheepuram", "Tamil Nadu"], ["IIITDM Kurnool", "Andhra Pradesh"],
  ["IIIT Lucknow", "Uttar Pradesh"], ["IIIT Guwahati", "Assam"], ["IIIT Vadodara", "Gujarat"],
  ["IIIT Kota", "Rajasthan"], ["IIIT Sri City", "Andhra Pradesh"], ["IIIT Dharwad", "Karnataka"],
  ["IIIT Kalyani", "West Bengal"], ["IIIT Una", "Himachal Pradesh"], ["IIIT Sonepat", "Haryana"],
  ["IIIT Kottayam", "Kerala"], ["IIIT Pune", "Maharashtra"], ["IIIT Nagpur", "Maharashtra"],
  ["IIIT Ranchi", "Jharkhand"], ["IIIT Manipur", "Manipur"], ["IIIT Tiruchirappalli", "Tamil Nadu"],
  ["IIIT Bhagalpur", "Bihar"], ["IIIT Bhopal", "Madhya Pradesh"], ["IIIT Surat", "Gujarat"],
  ["IIIT Agartala", "Tripura"], ["IIIT Raichur", "Karnataka"], ["IIIT Bhubaneswar", "Odisha"],
  ["IIIT Naya Raipur", "Chhattisgarh"],
];

const BITS = [
  ["BITS Pilani, Pilani Campus", "Rajasthan"], ["BITS Pilani, K K Birla Goa Campus", "Goa"],
  ["BITS Pilani, Hyderabad Campus", "Telangana"],
];

const GFTIS = [
  ["IIEST Shibpur", "West Bengal"], ["Punjab Engineering College (PEC), Chandigarh", "Chandigarh"],
  ["SLIET Longowal", "Punjab"], ["BIT Mesra", "Jharkhand"], ["NIAMT (formerly NIFFT) Ranchi", "Jharkhand"],
  ["Assam University, Silchar", "Assam"], ["Tezpur University", "Assam"], ["Mizoram University", "Mizoram"],
  ["Gurukula Kangri Vishwavidyalaya", "Uttarakhand"], ["J.K. Institute of Applied Physics & Technology, Allahabad", "Uttar Pradesh"],
  ["JNU School of Engineering", "Delhi"], ["NERIST Itanagar", "Arunachal Pradesh"],
];

const STATE_AND_PRIVATE = [
  ["Delhi Technological University (DTU)", "Delhi"], ["Institute of Chemical Technology (ICT) Mumbai", "Maharashtra"], ["Netaji Subhas University of Technology (NSUT)", "Delhi"],
  ["IGDTUW Delhi", "Delhi"], ["Jadavpur University", "West Bengal"], ["COEP Technological University, Pune", "Maharashtra"],
  ["VJTI Mumbai", "Maharashtra"], ["College of Engineering Guindy (Anna University)", "Tamil Nadu"],
  ["PSG College of Technology", "Tamil Nadu"], ["RV College of Engineering", "Karnataka"],
  ["BMS College of Engineering", "Karnataka"], ["PES University", "Karnataka"], ["MS Ramaiah Institute of Technology", "Karnataka"],
  ["University Visvesvaraya College of Engineering (UVCE)", "Karnataka"], ["Thapar Institute of Engineering & Technology", "Punjab"],
  ["Harcourt Butler Technical University (HBTU)", "Uttar Pradesh"], ["Madan Mohan Malaviya University of Technology", "Uttar Pradesh"],
  ["Jamia Millia Islamia (Faculty of Engg.)", "Delhi"], ["Aligarh Muslim University (ZHCET)", "Uttar Pradesh"],
  ["Osmania University College of Engineering", "Telangana"], ["JNTU Hyderabad (UCEH)", "Telangana"],
  ["Andhra University College of Engineering", "Andhra Pradesh"], ["College of Engineering Trivandrum (CET)", "Kerala"],
  ["LD College of Engineering", "Gujarat"], ["Nirma University", "Gujarat"], ["DA-IICT Gandhinagar", "Gujarat"],
  ["VIT Vellore", "Tamil Nadu"], ["VIT-AP Amaravati", "Andhra Pradesh"], ["VIT Bhopal", "Madhya Pradesh"], ["VIT Chennai", "Tamil Nadu"],
  ["Manipal Institute of Technology", "Karnataka"], ["SRM Institute of Science & Technology, Kattankulathur", "Tamil Nadu"],
  ["Amrita Vishwa Vidyapeetham (Coimbatore)", "Tamil Nadu"], ["KIIT Bhubaneswar", "Odisha"],
  ["Shiv Nadar University", "Uttar Pradesh"], ["Ashoka University (B.Tech CS)", "Haryana"], ["Plaksha University", "Punjab"],
  ["LNMIIT Jaipur", "Rajasthan"], ["Jaypee Institute of Information Technology (JIIT) Noida", "Uttar Pradesh"],
  ["Lovely Professional University (LPU)", "Punjab"], ["Chandigarh University", "Punjab"], ["Chitkara University", "Punjab"],
  ["SASTRA University", "Tamil Nadu"], ["SSN College of Engineering", "Tamil Nadu"], ["Kalinga / Siksha 'O' Anusandhan (ITER)", "Odisha"],
  ["NMIMS MPSTME Mumbai", "Maharashtra"], ["DJ Sanghvi College of Engineering", "Maharashtra"],
  ["Sardar Patel Institute of Technology (SPIT)", "Maharashtra"], ["MIT World Peace University, Pune", "Maharashtra"],
  ["Symbiosis Institute of Technology", "Maharashtra"], ["Bennett University", "Uttar Pradesh"], ["Amity University, Noida", "Uttar Pradesh"],
  ["Christ University (School of Engg.)", "Karnataka"], ["Dayananda Sagar College of Engineering", "Karnataka"],
  ["CVR / CBIT Hyderabad", "Telangana"], ["Vasavi College of Engineering", "Telangana"],
];

function build(list, type) {
  return list.map(([name, state]) => ({
    id: (type + "-" + name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""),
    name, state, type,
    scheme: type === "BITS" ? "bits" : "common",
    minAttendance: 75,
  }));
}

export const COLLEGES = [
  ...build(IITS, "IIT"),
  ...build(NITS, "NIT"),
  ...build(IIITS, "IIIT"),
  ...build(BITS, "BITS"),
  ...build(GFTIS, "GFTI"),
  ...build(STATE_AND_PRIVATE, "Top State / Private"),
];

export const COLLEGE_TYPES = ["IIT", "NIT", "IIIT", "BITS", "GFTI", "Top State / Private"];
