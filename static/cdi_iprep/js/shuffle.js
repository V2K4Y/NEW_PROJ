DOMAIN_SALT = getDomainSalt();
VERBOSE = false;

function getDomainSalt(domain=null) {
    if(!domain) {
        // This gets useful in manual check cases like when admin is trying to resolve
        // questions resported by students on other domains
        var domain = location.hostname;
    }

    if(location.hostname === 'tests.edunguru.com') {
        // Currently we are using this logic to generate a new sorting order for questions shown on this domain
        domain += location.hostname;
    }

    const date = new Date();
    domain += date.getMonth()   // Using month number. ( Jan -> 0, Dec -> 11 )
    let salt = 0, idx, chr, hash="";
    if (domain.length === 0) return salt;
    for (idx = domain.length-1; idx >=0 ; idx--) {
        chr = domain.charCodeAt(idx);
        salt = ((salt << 10) + salt) + chr*idx;
        salt |= 0;
        hash += String(salt);
        if(hash.length > 256) {
            break;
        }
    }
    return btoa(hash).slice(2);
}

function saltNormalizer(n) {
    chr = DOMAIN_SALT[n%DOMAIN_SALT.length];
    if(isNaN(chr)) {
    // Character is not a number
        return chr.charCodeAt(0);
    } else {
        return parseInt(chr);
    }
}

function saltComparator(a, b) {
    var _a = saltNormalizer(a['sort_idx']);
    var _b = saltNormalizer(b['sort_idx']);
    if(_a > _b) {
        return -1;
    } else if (_a < _b) {
        return 1;
    } else {
        return 0;
    }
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
    if(VERBOSE) console.log('Intra-group shuffling:', groups_dict);

    // Group shuffling
    var shuffled_data = groupShuffling(groups_dict);
    if(VERBOSE) {
        console.log('shuffled_data:', shuffled_data);
        console.log('===================================\n\n\n\n');
    }

    // Update
    return shuffled_data;
}

function shuffle(json_data) {
    var test_mode_switch = 'render=test_mode';
    if(location.href.includes(test_mode_switch)) {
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