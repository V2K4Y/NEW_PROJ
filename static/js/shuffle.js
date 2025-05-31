// Global salt constant (set once)
let DOMAIN_SALT;
const VERBOSE = false;
// set salt according to user id 
function generateFixedSalt(domain = null,user_id) {
    if (!domain) domain = location.hostname;
    if(location.hostname === 'tests.edunguru.com') {
        // Currently we are using this logic to generate a new sorting order for questions shown on this domain
        domain += location.hostname;
    }
    const baseString = `${domain}_${user_id}`;

    let salt = 0, hash = "";
    for (let idx = baseString.length - 1; idx >= 0; idx--) {
        const chr = baseString.charCodeAt(idx);
        salt = ((salt << 5) - salt) + chr;
        salt |= 0;
        hash += String(Math.abs(salt));
        if (hash.length > 256) break;
    }
    const finalSalt = btoa(hash).slice(0, 32);
    return finalSalt;
}
function saltNormalizer(n) {
    const chr = DOMAIN_SALT[n % DOMAIN_SALT.length];
    if (isNaN(chr)) {
        return chr.charCodeAt(0);
    } else {
        return parseInt(chr);
    }
}

function saltComparator(a, b) {
    const _a = saltNormalizer(a['sort_idx']);
    const _b = saltNormalizer(b['sort_idx']);
    if (_a > _b) return -1;
    if (_a < _b) return 1;
    return saltNormalizer(a['sort_idx'] + 1) - saltNormalizer(b['sort_idx'] + 1);
}

function intraGroupShuffling(groups_dict) {
    $.each(groups_dict, function(_, grp) {
        $.each(grp, function(_, que) {
            // Here shuffling can happen based on original question number
            que['sort_idx'] = que['order_sign'][0];
        });
        grp.sort(saltComparator);
    });
}

function groupShuffling(groups_dict) {
    // Create shuffle group's array with 'sort_idx' as grp_code
    var shuffled_groups_array = [];
    $.each(groups_dict, function(grp_code, grp) {
        shuffled_groups_array.push({'sort_idx': grp_code, 'data': grp});
    });

    // Shuffle based on grp_code
    shuffled_groups_array.sort(saltComparator);
    if(VERBOSE) console.log('shuffled_groups_array:', shuffled_groups_array);

    // Regenerate original data
    var shuffled_data = [];
    $.each(shuffled_groups_array, function(_, grp) {
        $.each(grp['data'], function(_, que) {
            delete que['sort_idx'];
            shuffled_data.push(que);
        });
    });
    return shuffled_data;
}

function groupifySecQuestions(sec_questions) {
    var groups_dict = {};
    var grp_code = null;
    $.each(sec_questions, function(_, que) {
        grp_code = que['order_sign'][1];
        if(grp_code in groups_dict) {
            groups_dict[grp_code].push(que);
        } else {
            groups_dict[grp_code] = [que];
        }
    });
    return groups_dict;
}

function shufflePerSection(sec_questions) {
    if(VERBOSE) console.log('Total Questions:', sec_questions.length);
    // Groupify
    var groups_dict = groupifySecQuestions(sec_questions);
    if(VERBOSE) console.log('Groupify:', groups_dict);

    // Intra-group shuffling
    intraGroupShuffling(groups_dict);
    if (VERBOSE) console.log('Intra-group shuffling:', groups_dict);

    // Group shuffling
    var shuffled_data = groupShuffling(groups_dict);
    if(VERBOSE) {
        console.log('shuffled_data:', shuffled_data);
        console.log('===================================\n\n\n\n');
    }

    return shuffled_data;
}

function shuffle(json_data,user_id) {
    DOMAIN_SALT = generateFixedSalt(user_id);
    const test_mode_switch = 'render=test_mode';
    if (location.href.includes(test_mode_switch)) {
        console.log('>> No shuffling under test mode');
        return;
    }
    if (location.pathname.includes("/my_report/") || location.pathname.includes("/quiz_report/")) {
        // For solution page
        if(json_data['shuffling']) {
            var que_data_reformed = [];
            $.each(json_data.sec_questions, function(_, que) {
                que_data_reformed.push({
                    'data': que,
                    'order_sign': que[9],
                });
            });
            que_data_reformed = shufflePerSection(que_data_reformed);
            $.each(que_data_reformed, function(idx, que) {
                json_data.sec_questions[idx] = que['data'];
            });
        }
    } else {
        // For test-environment
        $.each(json_data[0]['sec_details'], function(_, section) {
            if(section['shuffling']) {
                section['sec_questions'] = shufflePerSection(section['sec_questions']);
            }
        });
    }
}