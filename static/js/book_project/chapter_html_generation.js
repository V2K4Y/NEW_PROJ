function fixHTMLContentPresentation(book_font_size, pdf_width, pdf_height, column_count, option_img_max_width, max_option_width, table_max_width, column_width, margin_top_of_first_page, width_of_question_table, combat_mode) {
    /*
    book_font_size                  : Font Size of PDFs content.
    pdf_width                       : Width of created PDFs.
    pdf_height                      : Height of created PDFs.
    column_count                    : Column of created PDFs on Page.
    option_img_max_width                   : Max width of image which render in PDFs Contents.
    max_option_width                : If option width of the content is greater than this width than options are render in one column otherwise two column.
    table_max_width                 : If table width of the content is greater than this width than apply text wrapping
    column_width                    : Width of the page column
    margin_top_of_first_page        : Margin of first page on the top
    width_of_question_table         : Width of the question table
    */
    // Fix the image src when start img src with static than we add domain name on starting
    fixImgSrc();
    insertStyleOfChapter(book_font_size, pdf_width, pdf_height, column_count, option_img_max_width, column_width, margin_top_of_first_page, width_of_question_table, combat_mode);
    addFontSizeAndFamilyInHindiAndEnglishText("eg_book_practic_contents", (parseFloat(book_font_size)-0.5));
    addFontSizeAndFamilyInHindiAndEnglishText("eg_solution_content", (parseFloat(book_font_size)-0.5));
    prepareHTMLForPdf();
    imageSizeReducer(pdf_width, pdf_height, column_count, column_width);
    applyStyleToAllTablesBasedOnWidths(table_max_width);
    appendAllQuestionNumber();
    optionInTwoColumnAccordingToWidthOfContent(max_option_width);
    if (combat_mode !== 0) {
        removeSolutionInCombatMode(combat_mode, column_count, pdf_width);
    }
    document.body.innerHTML += `<div id="all_script_loaded"></div>`;
}

function insertStyleOfChapter(book_font_size, pdf_width, pdf_height, column_count, option_img_max_width, column_width, margin_top_of_first_page, width_of_question_table, combat_mode) {
    var margin_bottom_in_option = combat_mode !== 0 ? 0 : 2.1;
    var all_css = '<style>:root {--font-size: '+book_font_size+'pt;--pdf-size: '+pdf_width+'in '+pdf_height+'in;--column-count: '+column_count+';--option-img-max-width: '+option_img_max_width+'in;--qno-img-max-width: '+width_of_question_table+'px;--passage-img-max-width: '+column_width+'in;--margin-top-of-first-page : '+margin_top_of_first_page+'in;--margin-bottom-in-option : '+margin_bottom_in_option+'mm}@page {size: var(--pdf-size);margin-left: 0.7in !important;margin-top: 0.7in;margin-right: 0.7in !important;margin-bottom: 0.7in !important;counter-reset: page 1;}@page {margin-top: 1.2in;counter-increment: page;}@font-face{font-family: "Plantagenet Cherokee";src: url("https://testseries.edugorilla.com/static/fonts/Plantagenet-Cherokee.ttf");}body {font-family: "Cambria" !important;font-size: var(--font-size) !important;}img {max-width: var(--option-img-max-width) !important;}.eg_question img, .single_quation_passage img {max-width: var(--qno-img-max-width) !important;}.quation_passage img, .eg_solution_string img {max-width: var(--passage-img-max-width) !important;}table {border-collapse: collapse;}ul, ol {padding-left: 15px;margin: 0;}li::marker {font-size: var(--font-size) !important;}mjx-container {font-size: var(--font-size) !important;}mjx-math {white-space: normal !important;}mjx-mtable {display: initial !important;}.chapter_class {margin-top: var(--margin-top-of-first-page);column-count: var(--column-count);column-fill: balance;}.article_data p {margin: 0 !important;}.article_data table, table[eg_article_item] {font-family: "Cambria" !important;width: auto !important;}.section_name_heading {display: flex;justify-content: center;}.section_name_heading h3 {font-family: "Nirmala UI";background-color: #b42a30;color: #f8f5f5;padding: 1mm;margin: 0 0 2.1mm 0;text-align: center;font-weight: Bold !important;}.article_data table td, .quation_passage table td, .single_quation_passage table td, .eg_question table td, .option_string table td, .eg_solution_string table td {padding: 0px 4px !important;}.article_data table, .quation_passage table, .single_quation_passage table, .eg_question table, .eg_solution_string table {margin: 2mm 0 !important;}table[eg_article_item] td[style] {min-width: auto !important;height: auto !important;}table td {white-space: normal !important;}.eg_question table {max-width: 3.2in !important;width: auto !important;font-family: "Cambria" !important;font-size: var(--font-size) !important;}.option_number table {max-width: 3.2in !important;width: auto !important;font-family: "Cambria" !important;}.quation_passage, .eg_question, .single_quation_passage {font-family: "Cambria" !important;font-size: var(--font-size) !important;word-wrap: break-word !important;margin-bottom: 0.65mm !important;text-align: justify !important;}.eg_question {font-weight: bold !important;}.option_string_width p, .option_string_width div {display: inline;}.quation_passage div, .eg_question div, .single_quation_passage div {font-family: "Cambria" !important;font-size: var(--font-size) !important;word-wrap: break-word !important;}.eg_question_number, .option_number, .eg_sol_number {font-family: "Cambria" !important;font-size: var(--font-size) !important;vertical-align: top !important;width: 0.22in;}.eg_question_number p, .eg_sol_number p {margin: 0 2.5mm 0.65mm 0 !important;font-weight: bold;}.option_number p {margin: 0 2.5mm 0.65mm 0 !important;}.quation_passage p, .eg_question p, .single_quation_passage p {margin: 0 !important;font-family: "Cambria" !important;font-size: var(--font-size) !important;}.quation_passage table, .single_quation_passage table {font-size: var(--font-size) !important;font-family: "Cambria" !important;width: auto !important;}.quation_passage table td[style], .single_quation_passage table td[style] {min-width: auto !important;height: auto !important;}.prev_year_qno {text-align: right;font-family: "Tw Cen MT", sans-serif !important;font-style: italic !important;font-weight: bold !important;font-size: var(--font-size) !important;margin: 0 !important;}.option_string {vertical-align: top;padding-bottom: 0.65mm !important;text-align: justify !important;}.option_string p {margin: 0 0 0.65mm 0 !important;}.eg_option {padding-bottom: 0pt;font-size: var(--font-size) !important;margin-bottom: var(--margin-bottom-in-option) !important;}.answare_sheet {width: 3.6in !important;}.answare_sheet_table table tr td {border: 1px solid black !important;border-collapse: collapse !important;font-size: 6.5pt;word-wrap: break-word;text-align: center !important;font-weight: bold !important;padding: 1px 1px;}.eng_ans_td {font-family: "Calibri, sans-serif" !important;}.hindi_ans_td {font-family: "Nirmala UI" !important;font-size: 6pt !important;}.non_numeric_explanation {width: 3.4in !important;margin-top: 10px;}.non_numeric_explanation p {margin: 0 !important;font-size: var(--font-size) !important;font-family: "Cambria" !important;}.non_numeric_explanation table, .non_numeric_explanation th, .non_numeric_explanation td {border: 1px solid black !important;border-collapse: collapse !important;font-size: var(--font-size) !important;font-family: "Cambria" !important;padding: 1px 2px;}.eg_solution_string p {margin: 0 !important;font-family: "Cambria" !important;font-size: var(--font-size) !important;}.eg_solution_string table {font-family: "Cambria" !important;font-size: var(--font-size) !important;width: auto !important;}.eg_solution_string table td[style] {min-width: auto !important;height: auto !important;}.eg_solution_string {font-family: "Cambria" !important;font-size: var(--font-size) !important;margin-top: 4px;word-wrap: break-word !important;text-align: justify !important;margin-bottom: var(--margin-bottom-in-option) !important;}.eg_sol_number {background-color: #b42a30;color: #f8f5f5;padding: 1px 3px;}</style>';
    document.head.innerHTML += all_css;
}

function addFontSizeAndFamilyInHindiAndEnglishText(content_id, book_font_size) {
    var div_element = document.getElementById(content_id);
    var text_nodes = getTextNodes(div_element);
    for (var i = 0; i < text_nodes.length; i++) {
        var text_node = text_nodes[i];
        var text = text_node.nodeValue.trim();
        if (text !== "") {
            var words = text.split(/\s+/);
            var fragment = document.createDocumentFragment();
            words.forEach(function (word, i) {
                if (i===0) {
                    fragment.appendChild(document.createTextNode(" "));
                }
                if (containsHindi(word)) {
                    var span_element = document.createElement("span");
                    span_element.style.fontFamily = "Nirmala UI";
                    if (!isDescendantOfMathTag(text_node)) {
                        span_element.style.fontSize = book_font_size + "pt";
                    }
                    span_element.appendChild(document.createTextNode(word));
                    fragment.appendChild(span_element);
                } else if (containsCherokeeCharacters(word)) {
                    var span_element = document.createElement("span");
                    span_element.style.fontFamily = "Plantagenet Cherokee";
                    span_element.appendChild(document.createTextNode(word));
                    fragment.appendChild(span_element);
                } else {
                    fragment.appendChild(document.createTextNode(word));
                }
                fragment.appendChild(document.createTextNode(" "));
            });
            text_node.parentNode.replaceChild(fragment, text_node);
        }
    }
}

function getTextNodes(element) {
    var text_nodes = [];
    function traverse(node) {
      if (node.nodeType === Node.TEXT_NODE) {
        text_nodes.push(node);
      } else {
        for (var i = 0; i < node.childNodes.length; i++) {
            traverse(node.childNodes[i]);
        }
      }
    }
    if (element) {
        traverse(element);
    }
    return text_nodes;
}

function containsHindi(word) {
    var hindi_pattern = /[\u0900-\u097F]/;
    return hindi_pattern.test(word);
}

function containsCherokeeCharacters(word) {
    var cherokee_pattern = /[\u13A0-\u13FF]/;
    return cherokee_pattern.test(word);
}

function isDescendantOfMathTag(node) {
    while (node.parentNode) {
        node = node.parentNode;
        if (node.tagName === "math") {
            return true;
        }
        if (node.classList && node.classList.contains("MathJax")) {
            return true;
        }
    }
    return false;
}

function optionInTwoColumnAccordingToWidthOfContent(max_option_width) {
    var option_main_content = document.getElementsByClassName('option_main_content');
    let width_of_2_digit_option_number
    for (var i = 0; i < option_main_content.length; i++) {
        var main_content_element = option_main_content[i];
        var string_width_elements = main_content_element.getElementsByClassName('option_string_width');
        var opt_width_list = [];
        if (i === 98) {
            let width_of_2_digit_option_number_98 = option_main_content[97].parentElement.parentElement.previousElementSibling.getBoundingClientRect().width
            let width_of_2_digit_option_number_99 = option_main_content[98].parentElement.parentElement.previousElementSibling.getBoundingClientRect().width
            width_of_2_digit_option_number = width_of_2_digit_option_number_98 < width_of_2_digit_option_number_99 ? width_of_2_digit_option_number_98 : width_of_2_digit_option_number_99;
        }
        if (i >= 99) {
            var difference_of_option_width = main_content_element.parentElement.parentElement.previousElementSibling.getBoundingClientRect().width - width_of_2_digit_option_number
            main_content_element.style.width = (parseFloat(main_content_element.style.width) - difference_of_option_width) + 'px'
        }
        for (var opt_width = 0; opt_width < string_width_elements.length; opt_width++) {
            if ((string_width_elements.length) % 2 === 1 && opt_width === (string_width_elements.length - 1)) {
                (string_width_elements[opt_width].closest('td')).setAttribute('colspan', '3')
                continue;
            }
            var option_width = string_width_elements[opt_width].getBoundingClientRect().width;
            opt_width_list.push(option_width);
        }
        var quetions_options_max_width = Math.max.apply(null, opt_width_list);
        if (quetions_options_max_width < max_option_width) {
            var total_options_in_a_row = 2;
            opt_tr = option_main_content[i].getElementsByClassName('opt_table_row');
            for (index = 0; index < opt_tr.length; index += total_options_in_a_row) {
                if (opt_tr[index + 1]) {
                    opt_tr[index].innerHTML += opt_tr[index + 1].innerHTML;
                    opt_tr[index + 1].remove();
                    index -= 1;
                }
            }
        }
    }
}

function prepareHTMLForPdf() {
    var anchor_tags = document.getElementsByTagName('a');
    for (var i = 0; i < anchor_tags.length; i++) {
        anchor_tags[i].removeAttribute('href');
    }
    var mathml_elements = document.getElementsByClassName("MathJax");
    for (var math_ele = 0; math_ele < mathml_elements.length; math_ele++) {
        mathml_elements[math_ele].innerHTML = mathml_elements[math_ele].innerHTML.replace(/(\r\n|\n|\r)/gm, '');
    }
    var all_elements = document.getElementsByTagName('span');
    for (var i = all_elements.length - 1; i >= 0; i--) {
        if (all_elements[i].tagName.toLowerCase() === 'span' && !all_elements[i].textContent.trim() && !all_elements[i].querySelector('img')) {
            if (all_elements[i].classList.contains('MathJax') || all_elements[i].closest('.MathJax')) {
                continue;
            }
            all_elements[i].parentNode.removeChild(all_elements[i]);
        }
    }
    const all_math_tags = document.getElementsByTagName('math');
    for (let math_index = all_math_tags.length - 1; math_index >= 0; math_index--) {
        if (!all_math_tags[math_index].hasChildNodes() && !all_math_tags[math_index].textContent.trim()) {
            all_math_tags[math_index].parentNode.removeChild(all_math_tags[math_index]);
        }
    }
    // Remove Br tag present in a html
    removeBrTags();
    // Remove empty tag in a html content
    removeEmptyTags()
    // Remove tag which inside list
    removeTagsByNames();
    // Replace list[0] to list[1] pattern 
    replaceString();
}

function applyStyleToAllTablesBasedOnWidths(table_max_width) {
    class_name_list = ['.eg_question', '.option_string_width', '.quation_passage', '.eg_solution_string', '.single_quation_passage'];
    for (var class_index = 0; class_index < class_name_list.length; class_index++){
        applyStyleToTablesBasedOnWidths(class_name_list[class_index], table_max_width);
    }
}

function applyStyleToTablesBasedOnWidths(class_name, table_max_width){
    var container = document.querySelectorAll(class_name);
    if (container) {
        for (var table_index = 0; table_index < container.length; table_index++){
            var tables = container[table_index].getElementsByTagName('table');
            for (var index = 0; index < tables.length; index++) {
                if (tables[index].getBoundingClientRect().width > table_max_width) {
                    tables[index].setAttribute('style', 'word-break: break-all !important;');
                }
            }
        }
    }
}

// Remove a specific tag by its ID
function removeTagByName(tag_name) {
    var elements = document.getElementsByTagName(tag_name);
    var tag_array = Array.from(elements);
    tag_array.forEach(function (element) {
        var parent_element = element.parentNode;
        while (element.firstChild) {
            parent_element.insertBefore(element.firstChild, element);
        }
        parent_element.removeChild(element);
    });
}

function removeTagsByNames() {
    var tag_name_list = ['eg'];
    for (var i = 0; i < tag_name_list.length; i++) {
        removeTagByName(tag_name_list[i]);
    }
}

// Replace some pattern string using js
function replaceString() {
    var replace_html_tags = [['<br></p>', '</p>'], ['<br/></p>', '</p>'], ['<math ', '<b> </b><math '], ['</p><br/>', '</p>'], ['<br></span>', '</span>'], ['<br/></span>', '</span>']]
    var all_html_data = document.documentElement.innerHTML;
    replace_html_tags.forEach(function (replace_html_tag) {
        var regex = new RegExp(replace_html_tag[0], 'g');
        all_html_data = all_html_data.replace(regex, replace_html_tag[1]);
    });
    document.getElementsByClassName('chapter_class').innerHTML = all_html_data;
}

// This Function is used to add domain name in html image src if not available
function fixImgSrc(){
    var imgElements = document.getElementsByTagName('img');
    for (var i = 0; i < imgElements.length; i++) {
        var img = imgElements[i];
        var src = img.getAttribute('src');
        if (src && src.startsWith('static')) {
            img.setAttribute('src', 'https://testseries.edugorilla.com/' + src);
        }
    }
}

function removeBrTags() {
    function removeBrTagsStartAndEndOfInnerHtml(html_content) {
        // Remove br tag at the beginning and at the end of the inner html
        let inner_html = html_content.innerHTML;
        let cleaned_html = inner_html.replace(/\n[ ]*/g, '').replace(/^(<br>)+|(<br>)+$/g, '');
        html_content.innerHTML = cleaned_html;
        let child_elements = html_content.children;
        for (let i = 0; i < child_elements.length; i++) {
            removeBrTagsStartAndEndOfInnerHtml(child_elements[i]);
        }
    }

    question = document.getElementsByClassName("eg_question");
    for(let i = 0; i<question.length; i++){
        removeBrTagsStartAndEndOfInnerHtml(question[i]);
    }
    option = document.getElementsByClassName("eg_option");
    for(let i = 0; i<option.length; i++){
        removeBrTagsStartAndEndOfInnerHtml(option[i]);
    }
    solution = document.getElementsByClassName("eg_solution_string");
    for(let i = 0; i<solution.length; i++){
        removeBrTagsStartAndEndOfInnerHtml(solution[i]);
    }
}

function removeEmptyTags() {
    // Remove all empty tag which i have provide in a list 
    function removeTagBasisOfId(contentt_id) {
        var content_div = document.getElementById(contentt_id);
        if (!content_div) {
            return
        }
        var tag_list = ['div', 'p', 'table', 'math'];
        tag_list.forEach(function(tag_name) {
            var tags = content_div.getElementsByTagName(tag_name);
            for (var i = tags.length - 1; i >= 0; i--) {
                if (tags[i].textContent.trim() === '' && tags[i].children.length === 0) {
                    tags[i].parentNode.removeChild(tags[i]);
                }
            }
        });
    }
    tag_list = ["eg_book_practic_contents", "eg_solution_content"];
    for(let i = 0; i<tag_list.length; i++){
        removeTagBasisOfId(tag_list[i]);
    }
}

function appendQuestionNum(main_class, sub_class) {
    var eg_solution_strings = document.querySelectorAll(main_class);
    var skip_tag = ["IMG", "UL", "OL", "TABLE"];
    for (var i = 0; i < eg_solution_strings.length; i++) {
        var eg_sol_number = eg_solution_strings[i].querySelector(sub_class);
        var solution_string_node = eg_solution_strings[i].children[1]
        if (solution_string_node && eg_sol_number) {
            var bold_element = eg_sol_number.querySelector('.eg_sol_number b');
            if (bold_element) {
                bold_element.innerHTML = bold_element.innerHTML.replace(/\s/g, '');
            }
            if (eg_solution_strings[i].hasChildNodes()) {
                if (eg_solution_strings[i].childNodes[1].nodeType === Node.TEXT_NODE) {
                    continue
                }
            }
            if (skip_tag.includes(solution_string_node.tagName)){
                if (solution_string_node.tagName === "IMG") {
                    let second_img_child = solution_string_node;
                    let parent_container = second_img_child.parentElement;
                    let created_br_tag = document.createElement("br");
                    parent_container.insertBefore(created_br_tag, second_img_child);
                }
                continue
            }
            eg_sol_number.innerHTML = eg_sol_number.innerHTML.trim();
            solution_string_node.innerHTML = solution_string_node.innerHTML.trim();
            var space_node = document.createTextNode('\u00A0');
            solution_string_node.insertBefore(space_node, solution_string_node.firstChild);
            solution_string_node.insertBefore(eg_sol_number, solution_string_node.firstChild);
        }
    }
}

function appendAllQuestionNumber() {
    var tag_name_list = [[".eg_solution_string", '.eg_sol_number'], [".quation_passage", ".passage_number"]];
    for (var i = 0; i < tag_name_list.length; i++) {
        appendQuestionNum(tag_name_list[i][0], tag_name_list[i][1]);
    }
}

function convertInchInToPixel(value_in_inch, dpi=96){
    return (value_in_inch * dpi)
}


function fixImageHeightWidth(img_node, pdf_width_pixel, pdf_height_pixel) {
    var new_image_width = (img_node.getBoundingClientRect().width * pdf_width_pixel) / 816;
    var new_image_height = (img_node.getBoundingClientRect().height * pdf_height_pixel) / 1056;
    img_node.style.width = new_image_width + "px";
    img_node.style.height = new_image_height + "px";
}

function setImageDimension(img_node, column_count, column_width) {
    var new_image_width, new_image_height;
    var img_width_according_to_column_count = img_node.dataset[`book_with_${column_count}_col`];
    if (img_width_according_to_column_count !== undefined) {
        var img_dimensions = JSON.parse(img_width_according_to_column_count);
        new_image_width = img_dimensions[0];
        new_image_height = img_dimensions[1];
        img_node.style.width = new_image_width + "px";
        img_node.style.height = new_image_height + "px";
        if (new_image_width > column_width) {
            img_node.style.height = "auto";
        }
        if (img_node.closest('.eg_solution_string') !== null || img_node.closest('.sol_passage') !== null) {
            img_node.style.setProperty("max-width", column_width + "in", "important");
        }
    }
}

function imageSizeReducer(pdf_width, pdf_height, column_count, column_width) {
    // Reduce the image size to to change of PDF size that's why image get Blured in PDf But not in Web
    var page_width = convertInchInToPixel(pdf_width);
    var page_height = convertInchInToPixel(pdf_height);
    var all_images = document.getElementsByTagName("img");
    for (var i = 0; i < all_images.length; i++) {
        all_images[i].removeAttribute("class");
        all_images[i].removeAttribute("style");
        var img_width_according_to_column_count = all_images[i].dataset[`book_with_${column_count}_col`];
        if (img_width_according_to_column_count === undefined) {
            all_images[i].setAttribute("onload", `fixImageHeightWidth(this, ${page_width}, ${page_height})`);
        } else {
            setImageDimension(all_images[i], column_count, column_width);
        }
    }
}

function removeSolutionInCombatMode(combat_mode, column_count, pdf_width) {
    // This function is used to remove 40% of solution in book if combat_mode is ON
    let solutions = document.querySelectorAll('.eg_solution_string');
    let solutions_heights = [];

    for (let i = 0; i < solutions.length; i++) {
        solutions_heights.push(solutions[i].getBoundingClientRect().height);
    }

    let no_of_node_need_to_remove = Math.round((combat_mode/100) * solutions.length);
    for (let i = 0; i < no_of_node_need_to_remove; i++) {
        const max_index = solutions_heights.indexOf(Math.max(...solutions_heights));

        let div_width = pdf_width === 8.4 ? 0.4136 : 0.44;
        let span_width = 0.35;
        if (column_count === 2) {
            div_width = pdf_width === 8.4 ? 0.445 : 0.485;
        }
        if (max_index > 98) {
            div_width =  0.524
            if (column_count === 2) {
                div_width = pdf_width === 8.4 ? 0.53 : 0.58;
            }
            span_width = 0.46;
        }

        let solution_number_html = solutions[max_index].querySelector('.eg_sol_number');
        solutions[max_index].style.width = `${div_width}in`;
        solutions[max_index].style.display = 'inline-block';
        solution_number_html.style.width = `${span_width}in`;
        solution_number_html.style.display = 'inline-block';
        solutions[max_index].innerHTML = solution_number_html.outerHTML;
        solutions_heights[max_index] = -1;
    }
    $('.eg_sol_number b').attr('style', 'font-size: 8.5pt !important;');
}