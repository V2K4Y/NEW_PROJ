from bs4 import BeautifulSoup

def cleanString(x):
    soup = BeautifulSoup(x, "lxml")
    text = soup.getText()
    return ''.join(text.split())

def compareSignature(fname_present, last_signature, curr_signature):
    '''
    Many times for little caharacter variations, the algorithm should be robust, so that it doesn't start over-reacting,
    for little changes in text.
    Like:
        Choose the best option to fill blank (1).
    In this the last number can keep changing, but the passage coming after it may remain same.
    '''

    #########################################################
    question_continuous = False                         # Final flag, that decides question continuity
    min_cut_off_percent = 75                            # Min value that question must score to be tagged continuous
    min_idx_match_for_exclusive_allow = 50              # When score falls in the "exclusive_allow_range" then exclsuive allow is granted based on this variable's min value
    exclusive_allow_range = [25, min_cut_off_percent]   # Exclusive allow is applied only for this range
    exclusive_allow = False                             # Exclusive allow flag even when score is in exclusive_allow_range
    max_character_changes_to_overlook = 5               # These many character changes will be overlooked, before quitting loop an deciding value of "idx_max_match"
    #########################################################

    #########################################################
    idx_max_match, character_changes_count = 0, 0
    for idx in range(len(curr_signature)):
        if idx >= len(last_signature):
            break
        if last_signature[idx] != curr_signature[idx]:
            # Absorb changes uptill a limit for robustness
            character_changes_count += 1
            if character_changes_count > max_character_changes_to_overlook:
                break
        else:
            idx_max_match += 1
    # Filter low noise
    if idx_max_match < 8:
        idx_max_match = 0
    #########################################################

    #########################################################
    '''
    For robustness comparison should happen on 2 parameters:
        1. Percentage overlap
        2. Initial matching characters    
    Algorithm:
        > "Percentage overlap" calculates the percent of content matching compared to the total number of characters
        > "Initial matching characters" should be used only when the percentage overlap falls much below the global
           weight, but still higher than a threshold
        > When the above condition is met, then it should evaluate true, when initial matching chatecter is also above
          a threshold. This condition saves the day when the after the inital matching scenario, the latter part of the
          sentence is very large which brings down the overall %
    '''
    match_percent = round((idx_max_match/len(curr_signature))*100, 2)
    if fname_present:
        # When fname is present matching should be strict
        if last_signature != curr_signature:
            idx_max_match, match_percent = 0, 0
    else:
        '''
        When fname is not present and considerable number of characters match, then it should be considered same even though the % is low,
            > This happens when initial passage is same, and in next line unique part of question is very long
            > This logic should only be allowed when provided that percentage was not very low (which can also happen for question having starting words same)
        '''
        if not fname_present:
            # If match is in "exclusive_allow_range" and initial matching characters are more than "min_idx_match_for_exclusive_allow", then it should be granted special pass
            if exclusive_allow_range[0] <= match_percent <= exclusive_allow_range[1] and idx_max_match > min_idx_match_for_exclusive_allow:
                exclusive_allow = True
    #########################################################

    # Decide fate and return
    if match_percent >= min_cut_off_percent or exclusive_allow:
        question_continuous = True
    return question_continuous, [idx_max_match, match_percent, exclusive_allow]

def main(qdata, lang_code, verbose=False):
    insight = dict()
    for sec in qdata['sec_details']:
        insight[sec['sec_id']] = []
        last_signature, curr_signature, group_code = "", "", -1
        if verbose: print('\n##', sec['sec_name'][lang_code])
        for idx_que, que in enumerate(sec['sec_questions']):
            fname_present = que['que'][lang_code].get('fname')
            if fname_present:
                # fname should be used a prior signature over q_string when present
                curr_signature = cleanString(que['fid']+que['que'][lang_code]['fname'])
            else:
                curr_signature = cleanString(que['que'][lang_code]['q_string'])
            # Compare signatures
            try:
                question_continuous, match_insight = compareSignature(fname_present, last_signature, curr_signature)
            except ZeroDivisionError:
                # This happens when the entire question is just an html image without any text. In that case we pass the uncleaned html
                curr_signature = que['que'][lang_code]['q_string']
                try:
                    question_continuous, match_insight = compareSignature(fname_present, last_signature, curr_signature)
                    print(">> Handled Exception:", sec['sec_name'][lang_code], idx_que)
                except ZeroDivisionError:
                    # This happens when the question is literally empty. These questions needs to be fixed manually
                    print(">> Question Empty:", sec['sec_name'][lang_code], idx_que)
                    print('    |', last_signature.encode())
                    print('    |', curr_signature.encode())
                    # Manually fixing values so that no exception happens for next cases
                    curr_signature = "abcdef"
                    question_continuous = False
                finally:
                    print()
            if not question_continuous:
                group_code += 1
            if verbose: print("{0:0>2} : {1:<10} {2:<10} Fate: {3} - {4}".format(idx_que+1, *match_insight[:2], int(question_continuous), group_code))
            # Update DS
            '''
            This convention ensures that the first question will always have the following signature [0, 0].
            It must always be in sync with the wl_admin.py which also has the same behaviour.
            '''
            order_sign = [idx_que, group_code]
            insight[sec['sec_id']].append(order_sign)
            # Update last
            last_signature = curr_signature
    return insight