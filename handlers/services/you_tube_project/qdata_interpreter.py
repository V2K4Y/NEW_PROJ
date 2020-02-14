import json
from bs4 import BeautifulSoup


IMG_PRESENT = False                                                                                         # check images in any in question and use to skip the questions
TRANSLATOR_DS = {}                                                                                          # subscripts and supersubscripts to translate
TAGS_KEY = {'para_start': '##p'}


def updateTranslator_dsWithSubscriptsSupersubscripts():
    global TRANSLATOR_DS
    # all subscripted and supersubscripted text to use for translate
    subscripts = ["", ""]
    supersubscrips = ["", ""]
    supersubscrips_with_normal_text = [
                    ("0123456789", "⁰¹²³⁴⁵⁶⁷⁸⁹"),
                    ('abcdefghijklmnopqrstuvwxyz', 'ᵃᵇᶜᵈᵉᶠᵍʰⁱʲᵏˡᵐⁿᵒᵖᑫʳˢᵗᵘᵛʷˣʸᶻ'),
                    ('ABDEGHIJKLMNOPRTUVW', 'ᴬᴮᴰᴱᴳᴴᴵᴶᴷᴸᴹᴺᴼᴾᴿᵀᵁⱽᵂ'),
                    ("+-=()", "⁺⁻⁼⁽⁾"),
                    ('αβγδεθιφψχ', 'ᵅᵝᵞᵟᵋᶿᶥᶲᵠᵡ')
                    ]

    subscripts_with_normal_text =  [
                ('0123456789', '₀₁₂₃₄₅₆₇₈₉'),
                ('aehijklmnoprstuvxy', 'ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓᵧ'),
                ('AEHIJKLMNOPRSTUVXY', 'ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓᵧ'),
                ('+-=()', '₊₋₌₍₎'),
                ('βγρψχƏ', 'ᵦᵧᵨᵩᵪₔ')
                ]

    for idx, scripts in enumerate(subscripts_with_normal_text):
        subscripts[0] += scripts[0]
        subscripts[1] += scripts[1]
        supersubscrips[0] += supersubscrips_with_normal_text[idx][0]
        supersubscrips[1] += supersubscrips_with_normal_text[idx][1]
    sub = str.maketrans(subscripts[0], subscripts[1])                                                        # 'str' function 'maketras' to translate normal text to scripted text
    sup = str.maketrans(supersubscrips[0], supersubscrips[1])
    TRANSLATOR_DS =  {"sub":sub, "sup":sup}


def getSubscritSupersubscriptTranslatedData(html_str):
    # clean iterated string by removing html tags
    global IMG_PRESENT
    soup = BeautifulSoup(html_str, "html")
    for node in soup.find_all(["sub", "sup", "img"]):
        if node.name == "sub":
            node.replace_with(node.get_text().translate(TRANSLATOR_DS["sub"]))                               # convert normal text subscripted text by translate
        elif node.name == "sup":
            node.replace_with(node.get_text().translate(TRANSLATOR_DS["sup"]))                               # convert normal text supersubscripted text by translate
        elif node.name == "img":
            IMG_PRESENT = True
    # here tag p is parent of tag sub and sup then we have to perform this operation after tag sub and sup
    for node in soup.find_all(["p"]):
        if node.name == "p":
            node.replace_with(" %s %s" % (TAGS_KEY['para_start'], node.get_text()))
    clean_str = soup.get_text().replace("\xa0", " ")                                                         # replace non breaking space with space
    return clean_str


def parseSanitizeQuestionAnswerData(que_node, answer, lang_code):
    global IMG_PRESENT

    data_dict_ds_array = []                                                                                  # store all dictionary data in a list form
    # Iterate data in dictionary form to pass the framewor
    # Convert superscript and subscript from data in current question node
    question    = getSubscritSupersubscriptTranslatedData(que_node['que'][lang_code]['q_string'])
    options     = [getSubscritSupersubscriptTranslatedData(option) for option in que_node['que'][lang_code]['q_option']]
    answer_ds   = answer[lang_code]
    ans_index   = (answer_ds[0]).index(1)
    explanation = getSubscritSupersubscriptTranslatedData(answer_ds[1])

    # Ignore question if image was present
    if IMG_PRESENT:
        IMG_PRESENT = False
        return None

    # Restructure that data as per the requirements of main.py
    data_dict_ds = {
        "question" : question,
        "options" : options,
        "answer_index" : ans_index,
        "explanation" : explanation
    }

    # Append to "data_dict_ds_array"
    data_dict_ds_array.append(data_dict_ds)
    return data_dict_ds


############################################# RESOURCES INITIALIZATION #################################################

updateTranslator_dsWithSubscriptsSupersubscripts()

########################################################################################################################