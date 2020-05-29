from PIL import ImageFont
from .qdata_interpreter import TAGS_KEY
from pyvips import Image as pyImage
import cgi

BASE_FONT_PATH = 'handlers/services/you_tube_project/fonts'
LOCAL_PRESENT_FONTS = {
    'Roboto-Bold.ttf': "%s/Roboto-Bold.ttf" % BASE_FONT_PATH
}

################################################# FONT BASED UTILS #################################################

def checkIfFontValid(font_name):
    if font_name in LOCAL_PRESENT_FONTS:
        return True
    return False


def loadFontObject(font_name, font_size):
    if checkIfFontValid(font_name):
        return ImageFont.truetype(LOCAL_PRESENT_FONTS[font_name], font_size)
    return None

####################################################################################################################


def getOptionMaxSize(options_text_array, font, allowed_max_width_per_option, box_internal_padding, language_code):
    option_min_width = 510                                                                                                # option min width constant value
    option_max_width, option_max_height = 0, 0
    # If the values are not known previously, calculate the max width & height to be allocated to each option box
    # This is done so that the final width & height of all options are same.
    for full_text in options_text_array:
        wrapped_line_text_array = textWrapper(full_text, font, allowed_max_width_per_option, language_code)
        curr_option_max_width = max(map(lambda line: getFontSizeByLanguage(line, font, language_code)[0], wrapped_line_text_array))                     # Find the max width among all the lines
        curr_option_max_height = getFontSizeByLanguage("hg", font, language_code)[1] * len(wrapped_line_text_array)                                     # Find the total height of all the lines
        # Update global max, if current is greater
        option_max_width = curr_option_max_width if curr_option_max_width > option_max_width else option_max_width
        option_max_height = curr_option_max_height if curr_option_max_height > option_max_height else option_max_height

    # Add the internal padding. This should be done only after its already calculated from above.
    option_max_width += 2*box_internal_padding + getFontSizeByLanguage("a.", font, language_code)[0]
    option_max_height += 2*box_internal_padding
    
    if option_max_width<option_min_width:
        option_max_width = option_min_width

    return option_max_width, option_max_height


def textWrapper(text, font, writing_space_width, language_code, first_line_offset_width=0):
    """
    Break given text into lines when the width of text in given font on that line gets bigger than the allowed max-width
    """
    words = text.split()                                 # Split the words by spaces
    lines = ['']                                         # Start forming lines of these words based on the allowed max-width
    for idx, word in enumerate(words):
        line_empty = not lines[-1]                       # Prepare a variable that indicates whether the current line is empty or not

        if word == TAGS_KEY['para_start']:               # Check for paragraphs in text by specific key which has been included during extracting the data. New lines are added when such keys are found.
            if idx != 0:                                 # No need to add newline when the key is encountered at the start of line. Having an extra space at start looks bad and is un-necessary.
                lines.append("")
        else:
            # Calculate "current_line_width"
            current_line_width = getFontSizeByLanguage(lines[-1] + word, font, language_code)[0]
            if len(lines) == 1:
                current_line_width += first_line_offset_width

                # Append lines DS based on "current_line_width"
            if current_line_width < writing_space_width:
                # If line wasn't empty, make sure there is a space before the word
                space = "" if line_empty else " "
                lines[-1] += space + word
            else:
                if line_empty: lines[-1] = word          # if the word was already empty, update it (happens when the word itself is larger than allowed width)
                else:          lines.append(word)        # else append
    return lines


def calculateDynamicSpacingValues(base_img_size, data_dict_ds, font_ds, normal_absolute_values, explanation_required_absolute_paraters, language_code):
    """ Calculate dynamic spacing to set video contents offsets dynamically """
    # Page max width
    max_width  = base_img_size[0] * (1 - 2*normal_absolute_values['page_margin_percent_x'])

    # Calculate question height requirements
    question_start_padding_value = base_img_size[1]*normal_absolute_values['que_offset_percent_y']
    question_height = getFontSizeByLanguage("hg", font_ds["normal"], language_code)[1] * len(textWrapper(data_dict_ds["question"], font_ds["normal"], max_width, language_code))

    # Calculate option height requirements
    allowed_max_width_per_option = max_width*normal_absolute_values['option_max_width_offset']
    option_max_height = getOptionMaxSize(data_dict_ds['options'], font_ds["normal"], allowed_max_width_per_option, explanation_required_absolute_paraters['box_internal_padding'], language_code)[1]
    option_1_3_y_padding = option_max_height + 0.02*max_width
    options_height = option_max_height*2 + (option_1_3_y_padding - option_max_height)

    # Calculate answer height requirements
    ans_height = option_max_height

    # Calculate explanation height requirements
    explanation_label_box_height = getFontSizeByLanguage(explanation_required_absolute_paraters['explanation_label_text'], font_ds["normal"], language_code)[1] + 2*explanation_required_absolute_paraters['box_internal_padding']
    explanation_wrapped_line_text_array = textWrapper(data_dict_ds['explanation'], font_ds["normal"], max_width - 2*explanation_required_absolute_paraters['box_internal_padding'], language_code)
    explanation_height = getFontSizeByLanguage("hg", font_ds['explanation'], language_code)[1] * len(explanation_wrapped_line_text_array) + 2*explanation_required_absolute_paraters['box_internal_padding']

    # SPACE ESTIMATE 1: Padding between Question & Option for frame layout 1 (variable: padding_between_que_opt)
    option_extra_padding_from_question = 40
    clock_offset_percent_y = (base_img_size[1] - (normal_absolute_values['question_ribbon_offset']*base_img_size[1] + normal_absolute_values['clock_img_height']))/base_img_size[1]    
    clock_offset_value_from_bottom = base_img_size[1] - (base_img_size[1] * clock_offset_percent_y)
    external_padding_value = question_start_padding_value + clock_offset_value_from_bottom + option_extra_padding_from_question
    padding_between_que_opt = (base_img_size[1] - (question_height + options_height + external_padding_value))/2
    new_question_height_with_padding = question_start_padding_value + question_height + padding_between_que_opt

    # SPACE ESTIMATE 2: Padding between Question & Answer & Solution for frame layout 2 (variable: padding_between_que_ans_exp)
    padding_between_que_ans = (base_img_size[1] - (question_start_padding_value + question_height + ans_height + explanation_label_box_height + explanation_height + explanation_required_absolute_paraters['explanation_down_padding']))/2
    if padding_between_que_ans >= normal_absolute_values['min_ans_padding_from_question']:
        abs_y_answer_start = question_start_padding_value + question_height + normal_absolute_values['min_ans_padding_from_question']
    else:
        abs_y_answer_start = question_start_padding_value + question_height + padding_between_que_ans
    abs_y_explanation_start = abs_y_answer_start + ans_height + normal_absolute_values['explanation_padding_from_answer']                # keep static position for explanation with respect to answer
    if padding_between_que_opt < 0 or padding_between_que_ans < 0:
        return None
    else:
        dynamic_spacing_values_ds = {
            'abs_y_option_start': new_question_height_with_padding,
            'abs_y_answer_start': abs_y_answer_start,
            'abs_y_explanation_start': abs_y_explanation_start,
            'explanation_height': explanation_height
        }
        return dynamic_spacing_values_ds


def getFontSizeByLanguage(string, font, language_code, remove_height_offset=False):
    # get fontsize according to language
    string = cgi.escape(string)                   # Here preparing string to render if any special symbol found then convert into html code for render like(& to &amp;)
    if int(language_code) == 1:
        size = font.getsize(string)
        if remove_height_offset:
            size[1] -= font.getoffset(string)[1]
    else:
        size = pyImage.text(string, dpi=font['font_size'], font=font['font_file']).width, pyImage.text(string, dpi=font['font_size'], font=font['font_file']).height
    
    return size