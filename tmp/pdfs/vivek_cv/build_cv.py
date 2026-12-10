from pathlib import Path

from reportlab.lib.colors import HexColor, black
from reportlab.lib.pagesizes import letter
from reportlab.pdfbase.pdfmetrics import stringWidth
from reportlab.pdfgen import canvas


OUT = Path(__file__).resolve().parents[3] / "output" / "pdf" / "Vivek_Kumar_Yadav_CV.pdf"
OUT.parent.mkdir(parents=True, exist_ok=True)

PAGE_W, PAGE_H = letter
LEFT, RIGHT = 22, PAGE_W - 22
GREEN = HexColor("#08745D")
GOLD = HexColor("#B56A00")
TEXT = HexColor("#171717")


def wrap(text, font, size, width):
    words = text.split()
    lines, current = [], ""
    for word in words:
        candidate = word if not current else current + " " + word
        if stringWidth(candidate, font, size) <= width:
            current = candidate
        else:
            if current:
                lines.append(current)
            current = word
    if current:
        lines.append(current)
    return lines


c = canvas.Canvas(str(OUT), pagesize=letter)
c.setTitle("Vivek Kumar Yadav - Full Stack Developer")
c.setAuthor("Vivek Kumar Yadav")
y = PAGE_H - 31


def section(title):
    global y
    c.setFillColor(GREEN)
    c.setFont("Times-Bold", 13.2)
    c.drawString(LEFT, y, title)
    title_w = stringWidth(title, "Times-Bold", 13.2)
    c.setStrokeColor(GOLD)
    c.setLineWidth(0.45)
    c.line(LEFT + title_w + 6, y + 2.4, RIGHT, y + 2.4)
    y -= 16


def two_col_title(name, dates, role, location, gap_after=5):
    global y
    c.setFillColor(TEXT)
    c.setFont("Times-Bold", 10.2)
    c.drawString(LEFT + 10, y, name)
    c.drawRightString(RIGHT - 1, y, dates)
    y -= 11
    c.setFont("Times-Italic", 9.5)
    c.drawString(LEFT + 10, y, role)
    c.drawRightString(RIGHT - 1, y, location)
    y -= 11 + gap_after


def bullet(text, size=8.75, leading=10.0, indent=30, gap=1.1):
    global y
    bullet_x = LEFT + indent - 9
    text_x = LEFT + indent
    lines = wrap(text, "Times-Roman", size, RIGHT - text_x)
    c.setFillColor(TEXT)
    c.setFont("Times-Roman", size)
    c.drawString(bullet_x, y, "-")
    for line in lines:
        c.drawString(text_x, y, line)
        y -= leading
    y -= gap


# Header
c.setFillColor(GREEN)
c.setFont("Times-Roman", 26)
name = "Vivek Kumar Yadav"
c.drawCentredString(PAGE_W / 2, y, name)
y -= 16
c.setStrokeColor(GOLD)
c.setLineWidth(0.45)
c.line(LEFT, y + 5, RIGHT, y + 5)

contacts = [
    ("7350454114", "tel:7350454114"),
    ("vivekkumar024y@gmail.com", "mailto:vivekkumar024y@gmail.com"),
    ("linkedin.com/in/vivekkumar024", "https://linkedin.com/in/vivekkumar024/"),
    ("github.com/V2K4Y", "https://github.com/V2K4Y"),
    ("Portfolio", "https://vivek24.netlify.app"),
]
c.setFillColor(TEXT)
c.setFont("Times-Roman", 8.7)
sep = "  |  "
total = sum(stringWidth(t, "Times-Roman", 8.7) for t, _ in contacts) + stringWidth(sep, "Times-Roman", 8.7) * (len(contacts) - 1)
x = (PAGE_W - total) / 2
for idx, (text, url) in enumerate(contacts):
    w = stringWidth(text, "Times-Roman", 8.7)
    c.drawString(x, y, text)
    c.linkURL(url, (x, y - 1, x + w, y + 9), relative=0)
    x += w
    if idx < len(contacts) - 1:
        c.setFillColor(HexColor("#666666"))
        c.drawString(x, y, sep)
        x += stringWidth(sep, "Times-Roman", 8.7)
        c.setFillColor(TEXT)
y -= 10
c.setStrokeColor(GOLD)
c.line(LEFT, y + 4, RIGHT, y + 4)
y -= 10

# Summary
c.setFillColor(GREEN)
c.setFont("Times-Bold", 12.3)
c.drawString(LEFT, y, "Summary")
summary_x = LEFT + stringWidth("Summary", "Times-Bold", 12.3) + 8
c.setFillColor(TEXT)
c.setFont("Times-Roman", 9.25)
summary = ("Full Stack Developer with 2+ years building scalable web applications across React.js, Next.js, "
           "Node.js, and TypeScript. Skilled in responsive UIs, RESTful APIs, microservices, and relational "
           "databases, with a focus on performance, clean architecture, and production-ready code.")
summary_lines = wrap(summary, "Times-Roman", 9.25, RIGHT - summary_x)
c.drawString(summary_x, y, summary_lines[0])
y -= 10.5
for line in wrap(" ".join(summary_lines[1:]), "Times-Roman", 9.25, RIGHT - LEFT):
    c.drawString(LEFT, y, line)
    y -= 10.5
y -= 4

# Education
section("Education")
c.setFillColor(TEXT)
c.setFont("Times-Bold", 10.1)
c.drawString(LEFT + 10, y, "Ajay Kumar Garg Engineering College")
c.drawRightString(RIGHT - 1, y, "2018 - 2022")
y -= 10.5
c.setFont("Times-Italic", 9.3)
c.drawString(LEFT + 10, y, "Bachelor of Technology in Computer Science Engineering")
c.drawRightString(RIGHT - 1, y, "Ghaziabad, UP")
y -= 11
c.setFont("Times-Bold", 10.1)
c.drawString(LEFT + 10, y, "KV Southern Command")
c.drawRightString(RIGHT - 1, y, "2016 - 2017")
y -= 10.5
c.setFont("Times-Italic", 9.3)
c.drawString(LEFT + 10, y, "Intermediate (CBSE)")
y -= 15

# Experience
section("Experience")
two_col_title("Infobay.ai", "Jan 2026 - Present", "Application Developer", "Lucknow, UP", gap_after=1)
bullet("Developed and optimized scalable React.js and Next.js applications, improving page-load performance by ~30% through server-side rendering, code splitting, and lazy loading.")
bullet("Developed client-facing websites with React.js, Next.js, and Node.js, delivering responsive interfaces and reliable RESTful API integrations.")
bullet("Delivered end-to-end frontend and backend features, accelerating delivery by 35% through reusable components, API optimization, and cross-functional collaboration.")
bullet("Built a secure, asynchronous data-export platform with chunked processing and parallel workers, enabling reliable delivery of large, client-isolated datasets.", gap=4)

two_col_title("Egisedge Technologies Pvt Ltd", "Jan 2025 - Dec 2025", "Associate Developer", "Gurugram, Haryana", gap_after=1)
bullet("Built a React.js vendor portal for profile, invoice, and transaction management, lifting self-service efficiency by 70%.")
bullet("Optimized PolicyBazaar dashboards with refined API integration, cutting report load times by 40%.")
bullet("Built interactive Oracle BI Publisher and OTBI reports for stakeholder business intelligence.", gap=4)

two_col_title("Avataar Skincare Technologies", "Oct 2023 - Nov 2024", "Full Stack Developer", "Okhla, New Delhi", gap_after=1)
bullet("Built full-stack customer and internal dashboard modules, optimizing MySQL queries and Node.js, Express.js, and Nest.js API integrations to improve processing speed by 20%.")
bullet("Developed a real-time client and therapist monitoring dashboard, improving booking-management efficiency by 30% and enabling faster, data-driven service.")
bullet("Engineered dynamic booking-slot logic using expertise, machine availability, and client preferences, boosting scheduling efficiency by 25%.", gap=4)

two_col_title("Vidya Mantra EduSystems Pvt. Ltd", "Aug 2022 - Sep 2022", "Front-End Developer", "NSEZ, Noida", gap_after=1)
bullet("Developed and maintained responsive applications using JavaScript, HTML5, CSS3, Vue.js, and Tailwind CSS.")
bullet("Optimized interfaces for seamless, cross-browser user interaction.", gap=4)

# Projects
section("Projects")
two_col_title("Payment Wallet Service", "Apr 2023 - Present", "Next.js, Node.js, Express.js, Prisma (ORM), PostgreSQL, Turborepo", "", gap_after=1)
bullet("Developed a full-stack payment wallet application using Next.js, Node.js, and Express.js.")
bullet("Implemented secure token-based authentication with NextAuth for registration and login, protecting user data and privacy.")
bullet("Integrated Prisma ORM with PostgreSQL and used Turborepo for scalable monorepo management.", gap=4)

# Skills
section("Skills")
skills = [
    ("Languages", "JavaScript, TypeScript, SQL, HTML5, CSS3"),
    ("Frontend", "React.js, Next.js, Redux Toolkit, Vue.js, Tailwind CSS, Responsive Design"),
    ("Backend & Data", "Node.js, Express.js, Nest.js, REST APIs, Microservices, MySQL, PostgreSQL, MongoDB, Prisma"),
    ("Core & Tools", "OOP, DSA, System Design, Design Patterns, Agile, Git, GitHub, Docker, Postman, Linux"),
]
for label, value in skills:
    c.setFont("Times-Bold", 9.1)
    c.drawRightString(LEFT + 87, y, label)
    c.setFont("Times-Roman", 9.1)
    c.drawString(LEFT + 92, y, value)
    y -= 10.2

if y < 16:
    raise RuntimeError("CV content overflowed the page: y=%s" % y)

c.save()
print(OUT)
print("final_y=", y)
