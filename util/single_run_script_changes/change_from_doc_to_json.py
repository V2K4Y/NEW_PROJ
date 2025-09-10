import json
import os
import zipfile
import xml.etree.ElementTree as ET
from datetime import datetime
import re
import base64

# XML namespaces used in .docx files
NAMESPACES = {
    'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main',
    'a': 'http://schemas.openxmlformats.org/drawingml/2006/main',
    'r': 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
}


def parse_questions(paragraphs):
    questions = []
    current_q = None

    for para in paragraphs:
        text = para.get("text", "").strip()
        images = para.get("images", [])

        if not text and not images:
            continue

        # Start new question
        if re.match(r"^Q\.\d+", text):
            if current_q:
                questions.append(current_q)
            current_q = {
                "id": text.split()[0],
                "metadata": {},
                "text": " ".join(text.split()[1:]),
                "options": {},
                "solution": "",
                "images": []
            }
            if images:
                current_q["images"].extend(images)
            continue

        if not current_q:
            continue

        # Metadata lines
        if ":" in text and any(key in text for key in ["Question Type", "Difficulty", "Concept", "Sub concept", "Concept field", "Expected time"]):
            key, val = text.split(":", 1)
            current_q["metadata"][key.strip()] = val.strip()
            if images:
                current_q["images"].extend(images)
            continue

        # Options
        opt_match = re.match(r"^\((A|B|C|D)\)\s*(.*)", text)
        if opt_match:
            current_q["options"][opt_match.group(1)] = opt_match.group(2).strip()
            if images:
                current_q["images"].extend(images)
            continue

        # Solution
        if text.startswith("Sol."):
            current_q["solution"] = text
            if images:
                current_q["images"].extend(images)
            continue

        # Append to question text
        if text:
            current_q["text"] += " " + text
        if images:
            current_q["images"].extend(images)

    if current_q:
        questions.append(current_q)

    return questions


def extract_paragraphs_with_images(docx):
    xml_content = docx.read('word/document.xml')
    tree = ET.fromstring(xml_content)

    rels = {}
    if 'word/_rels/document.xml.rels' in docx.namelist():
        rels_xml = docx.read('word/_rels/document.xml.rels')
        rels_tree = ET.fromstring(rels_xml)
        for rel in rels_tree.findall('Relationship'):
            r_id = rel.attrib.get('Id')
            target = rel.attrib.get('Target')
            rels[r_id] = target

    paragraphs = []

    for para in tree.findall('.//w:p', NAMESPACES):
        texts = [node.text for node in para.findall('.//w:t', NAMESPACES) if node.text]
        para_text = "".join(texts).strip()

        images = []
        for blip in para.findall('.//a:blip', NAMESPACES):
            embed_id = blip.attrib.get('{%s}embed' % NAMESPACES['r'])
            if embed_id and embed_id in rels:
                img_path = 'word/' + rels[embed_id]
                if img_path in docx.namelist():
                    img_data = docx.read(img_path)
                    img_b64 = base64.b64encode(img_data).decode('utf-8')
                    images.append({
                        "filename": os.path.basename(img_path),
                        "data": img_b64
                    })

        paragraphs.append({"text": para_text, "images": images})

    return paragraphs


def docx_to_json(docx_path, output_path):
    if not os.path.exists(docx_path):
        raise FileNotFoundError("File not found: {}".format(docx_path))

    with zipfile.ZipFile(docx_path) as docx:
        paragraphs = extract_paragraphs_with_images(docx)

    questions = parse_questions(paragraphs)

    data = {
        "filename": os.path.basename(docx_path),
        "created_at": datetime.now().isoformat(),
        "questions": questions
    }

    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=4, ensure_ascii=False)


if __name__ == "__main__":
    input_file = "util/single_run_script_changes/PAPER 4 PHY E.M.I.docx"
    output_file = "util/single_run_script_changes/PAPER_4_PHY_EMI.json"

    docx_to_json(input_file, output_file)
    print("Conversion complete. JSON saved at: {}".format(output_file))