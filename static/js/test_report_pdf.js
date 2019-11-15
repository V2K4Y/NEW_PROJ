/*
This is a really beautiful and magical piece of code.
Its first version was written after non-stop codig of 19 hrs and around 150 progressive attempts.
The output of those 150 attempts are preserved for historical significance --- for me of-course :)
It makes me believe that there is a higher good, that we can all touch with our continuous efforts.
                                                            - 12 Nov 2018 (commit id: 224841fa4a9985e6d76a17b26bcb3a5930f47a71)
*/


/* 
    THIS JS IS USED FOR TWO PURPOSES,
        1.  Printing User Report PDF from My Report Section in My Profile.
        2. Printing Only Questions PDF from admin panel for Clients.
*/

//#################################################
var USER_REPORT_PDF = 0             // This key is kept global so that we can differentiate for which purpose the JS is called, Purposes are defined above.
var MAX_PDF_PAGE_HTML_ELEMENT_HEIGHT = 1750;
var MAX_QUE_PER_PDF = 18;
var FILE_NAME_PREFIX = 'report';
//#################################################


var CURR_PDF_FILE_INDEX = 0;
var REFORMED_DATA = null;       // Each element of array in this will correspond to 1 pdf file
var REFORMED_PASSAGES = null;
var SESSION_STORE_KEY_NAME = 'EDUGORILLA_PDF_DATA'
var SESSION_STORE_AGE = 4       // In seconds
var SECTION_CONTINUATION_SKIP_CODE = '%^&%';


function pdf_init() {
    // This function is executed when the Print PDF button is clicked in My report page for users
    USER_REPORT_PDF = 1;
    centerProgressArea();
    if(sessionStorageDataCheckAndRestore()) {
        // Start rendering remaining part
        generateQuestionsHTML();
        MathJax.typesetPromise();
    } else {
        var report_id = getReportIdFromUrl();
        var url_report_page = "/api/v1/testapp/testreport/" + report_id
        var url_questions_page = "/api/v1/mytests/test_report_data_for_pdf?rid=" + report_id;
        $.getJSON(url_report_page, function (json_data) {
            $('#report_page').html(getReportPage());
            report_page_updates(json_data.result.data);
            $.getJSON(url_questions_page, function (json_data) {
                // Reform data before starting the process
                REFORMED_DATA = splitDataByQueCount(json_data.result.data.sec_questions);
                REFORMED_PASSAGES = json_data.result.data.passages;
                generateQuestionsHTML();
                MathJax.typesetPromise();
            });
        });
    }
}

function questionpdf_init() {
    // This function is executed from the admin panel to print Questions PDF Only for specific clients
    centerProgressArea();
    if(sessionStorageDataCheckAndRestore()) {
        // Start rendering remaining part
        generateQuestionsHTML();
    } else {
        var urlArguments = getUrlArgument();
        var test_id = urlArguments['test_id'];
        var lang_id = urlArguments['lang_id'];
        var url_questions_page = `/admin/get_questions_pdf?action=get_download_question_pdf_data&test_id=${test_id}&lang_id=${lang_id}`;
        $.getJSON(url_questions_page, function (json_data) {
            // Reform data before starting the process
            REFORMED_DATA = splitDataByQueCount(json_data.result.data[1]);
            generateQuestionsHTML();
        });
    }
}

function centerProgressArea() {
    var obj = $('#progress_area');
    var screen_height = window.innerHeight;
    var padding_needed = Math.round((screen_height-obj.height())/2);
    obj.css('padding-top',`${padding_needed-20}px`);    // Slight adjustment to accomodate for #page_count
    obj.css('padding-bottom',`${padding_needed}px`);
}

/**************************************************//**************************************************/
/*
Authenticating whether session storage saved data belongs to the last call in continuity is exteremely important.
Otherwise pages can go missing, or wrong data will get dumped in PDF.
It can happen when something went wrong in between or user cancelled process before the last page got saved.
And because the last save action is responsible for cleaning the storage, so, existing data needs to be authenticated.
Currently it is authenticated by 2 checks:
    1. Report ID should match
    2. Its age should be less than SESSION_STORE_AGE
        (Session storage is saved just before reloading. And with False reload parameter, browser cache will surely be used.
         Hence the whole reload process should happen very quickly. Still we are taking a margin of SESSION_STORE_AGE just in case if the device is super slow, and takes time to load.)
*/
function sessionStorageDataCheckAndRestore() {
    if (sessionStorage.getItem(SESSION_STORE_KEY_NAME)) {
        var sess_json = JSON.parse(sessionStorage.getItem(SESSION_STORE_KEY_NAME));
        var time_gap = (new Date().getTime() - sess_json.DUMP_TIME)/1000;
        if (sess_json.REPORT_ID == getReportIdFromUrl() && time_gap < SESSION_STORE_AGE) {
            REFORMED_DATA = sess_json.REFORMED_DATA;
            CURR_PDF_FILE_INDEX = sess_json.CURR_PDF_FILE_INDEX;
            console.log(`>> Session data restored after partial progress (${CURR_PDF_FILE_INDEX}/${REFORMED_DATA.length}) :: Time gap - ${time_gap}`);
            return true;
        }
        console.log(">> Session data deleted (Old junk data found)");
        sessionStorage.removeItem(SESSION_STORE_KEY_NAME);
    }
    console.log(">> No session data found");
    return false;
}
function sessionStorageDumpData() {
    var sess_json = JSON.stringify({
            'REPORT_ID': location.pathname.split('/')[3],
            'CURR_PDF_FILE_INDEX': CURR_PDF_FILE_INDEX,
            'REFORMED_DATA': REFORMED_DATA,
            'DUMP_TIME': (new Date()).getTime()
        });
    sessionStorage.setItem(SESSION_STORE_KEY_NAME, sess_json);
    console.log(`>> Session data dumped after partial progress (${CURR_PDF_FILE_INDEX}/${REFORMED_DATA.length})`);
}
function splitDataByQueCount(json_data) {
    var reformed_data = []
    var curr_page = [];
    var curr_page_que_count = 0;
    $.each(json_data, function (idx_sec, sec_data) {
        curr_page.push([sec_data[0], []]);
        $.each(sec_data[1], function(idx_que, que) {
            if (curr_page_que_count >= MAX_QUE_PER_PDF) {
                reformed_data.push(curr_page);
                // SECTION_CONTINUATION_SKIP_CODE will help to distinguish between real section & a continued one.
                curr_page = [[SECTION_CONTINUATION_SKIP_CODE, []]];
                curr_page_que_count = 0;
            }
            curr_page[curr_page.length-1][1].push(que);
            curr_page_que_count += 1
        });
    });
    if (curr_page_que_count) {
        reformed_data.push(curr_page);
    }
    console.log(reformed_data);
    return reformed_data;
}
function getReportIdFromUrl() {
    return location.pathname.split('/')[3];
}

function getUrlArgument() {
    var vars = {};
    var parts = window.location.href.replace(/[?&]+([^=&]+)=([^&]*)/gi, function(m,key,value) {
        vars[key] = value;
    });
    return vars;
}
/**************************************************//**************************************************/


function report_page_updates(json_data) {
    function nu_ex(arg) {
        return isNaN(arg) ? 0 : arg;
    }
    function min_converter(sec_) {
        var min = Math.floor(sec_/60);
        var sec = Math.floor(sec_ - (min*60));
        return min + " Min " + ((sec>0) ? sec + " Sec": "");
    }

    var report_data = json_data;
    var your_data = [];
    var topper_data = [];
    var comparison_data = {}
    var a = 0; var b = 0; var c = 0; var d = 0; var e = 0; var f = 0; var g = 0; var h = 0; var hh = 0; var hhh = 0;
    for (var i = 0; i < report_data.scorecard.length; i++) {
        a += report_data.scorecard[i][1];
        b += report_data.scorecard[i][2];
        c += report_data.scorecard[i][3];
        d += report_data.scorecard[i][4];
        e += report_data.scorecard[i][5];
        f += report_data.scorecard[i][6];
        
        g += report_data.comparison.topper[i][1];
        h += report_data.comparison.topper[i][4];
        hh += report_data.comparison.topper[i][5];
        hhh += report_data.comparison.topper[i][2];

        your_data[report_data.scorecard[i][0]] = {"your_score": report_data.scorecard[i][1].toFixed(2), "total_score": report_data.scorecard[i][2], "accuracy": nu_ex((report_data.scorecard[i][5]*100)/report_data.scorecard[i][4]).toFixed(2), "correct": report_data.scorecard[i][5], "incorrect": report_data.scorecard[i][4] - report_data.scorecard[i][5]};
        topper_data[report_data.comparison.topper[i][0]] = {"score": report_data.comparison.topper[i][1].toFixed(2), "total_score": report_data.comparison.topper[i][2], "accuracy": nu_ex((report_data.comparison.topper[i][5]*100)/report_data.comparison.topper[i][4]).toFixed(2), "correct": report_data.comparison.topper[i][5], "incorrect": report_data.comparison.topper[i][4] - report_data.comparison.topper[i][5]};
    }
    your_data['Overall'] = {"your_score": a.toFixed(2), "total_score":b, "total_questions": c, "attempted": d, "correct": e, "not_visited": f, "percentile": (((report_data.overall_performance.air[1]-report_data.overall_performance.air[0])*100)/report_data.overall_performance.air[1]).toFixed(2), "percentage": ((a * 100)/b).toFixed(2), "incorrect": d - e, "not_attempted": c - d - f, "avg_time": min_converter(report_data.overall_performance.total_time/d), "accuracy": nu_ex(((e*100)/d).toFixed(2))};
    topper_data['Overall'] = {"score": g.toFixed(2), "total_score":hhh, "attempted": h, "correct": hh, "accuracy": nu_ex(((hh*100)/h).toFixed(2)), "incorrect": h - hh};
    comparison_data = {"you": your_data['Overall'], "topper": topper_data['Overall']};

    $("#2500").html(report_data.test_details.L5);
    $("#2503").html(your_data['Overall'].your_score);
    $("#2506").html(Math.ceil(your_data['Overall'].total_score));
    $("#2509").html(your_data['Overall'].accuracy);
    $("#2512").html(report_data.overall_performance.air[0]);
    $("#2515").html(report_data.overall_performance.air[1]);
    $("#2518").html(your_data['Overall'].percentage);
    $("#2521").html(your_data['Overall'].percentile);
    $("#2524").html(your_data['Overall'].attempted);
    $("#2527").html(your_data['Overall'].total_questions);
    $("#2530").html(your_data['Overall'].correct);
    $("#2533").html(your_data['Overall'].total_questions);
    $("#2536").html(your_data['Overall'].incorrect);
    $("#2539").html(your_data['Overall'].total_questions);
    $("#2542").html(your_data['Overall'].not_attempted);
    $("#2545").html(your_data['Overall'].not_visited);
    $("#2548").html(your_data['Overall'].avg_time);
    $("#2551").html(function() {
        var html = ""
        $.each(report_data.leaderboard, function(index, lead) {
            html += `
            <div class="student_report_name">
                <div class="student_report_nob">
                    <b>${index+1}</b>
                </div>
                <div class="student_report_nob_name">
                    <p class="tst_report_stdnt">${lead[0]}</p>
                    <p class="tst_report_totalmarks"><span>${lead[1]}</span>/<span>${Math.ceil(your_data['Overall'].total_score)}</span></p>
                </div>
            </div>
            `
        });
        return html;
    });
    $("#2554").html(function () {
        var html = "";
        $.each(report_data.scorecard, function(_, x) {
            html += `
                <tr">
                    <td>${x[0]}</td>
                    <td>${x[3]}</td>
                    <td>${x[4]}</td>
                    <td>${x[5]}</td>
                    <td>${nu_ex(((x[5]*100)/x[4])).toFixed(2)+'%'}</td>
                </tr>
                `
        });
        return html;
    });
    $("#2557").html(topper_data['Overall'].score);
    $("#2560").html(report_data.test_details.avg_score);
    $("#2563").html(your_data['Overall'].your_score);
}

function postIframeAction(obj) {
    obj.style.height = obj.contentWindow.document.body.scrollHeight + 30 + 'px';
    //obj.style.width = obj.contentWindow.document.body.scrollWidth + 30 + 'px';
    $("#iframe_count").html(parseInt($("#iframe_count").html()) + 1);
}

function generatePageFooter() {
    return `<div class="pdf_footer" style="text-align: center;">
                <div style="display: inline-block;">
                    <div style="display:table;">
                        <span style="display:table-cell; vertical-align:middle;">
                            &nbsp;<img crossorigin="anonymous" src="`+document.getElementsByName('brand_url')[0].value+ `/` +document.getElementsByName('logo_link')[0].value+`" alt="logo" style="max-width: 200px; max-height: 70px;"><br>
                            <span style="font-size: 60%">Copyright © 2018 `+document.getElementsByName('brand_name')[0].value+`</span>
                        </span>
                        &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;
                        <span style="display:table-cell; vertical-align:middle;">
                            <img src="/static/images/mail_15.png">&nbsp;&nbsp;`+document.getElementsByName('brand_email')[0].value+`
                            <br>
                            <img src="/static/images/url_15.png">&nbsp;&nbsp;`+document.getElementsByName('brand_url')[0].value+`
                        </span>
                </div>
                </div>
            </div>
            `
}

function generateQuestionsHTML() {
    $('#page_count').html(`Generating file ${CURR_PDF_FILE_INDEX+1} of ${REFORMED_DATA.length}`);
    var json_data = REFORMED_DATA[CURR_PDF_FILE_INDEX];
    // data_element_id index count starts from 0
    // Member variables
    var data_element_id = 0;
    var iframe_count = 0;
    //***************************************************************
    //***************************************************************
    // Member functions
    function getNewSectionHeading(sec_name) {
        return `
            <div class="ts_repo_heading" style="background: #ed413f;">
                <h2 style="color: black;font-size: 30px">${sec_name}</h2>
            </div>`;
    }
    function getIFrameHTML(que, callback) {
        if (que[8]) {
            iframe_count += 1;
            return `
                <iframe src="/static/media/qdump/${que[7]}/${que[8]}" width="100%" frameBorder="0" onload="postIframeAction(this)">
                    <p>Your browser does not support iframes.</p>
                </iframe><br><br>`;
        }
        return ``;
    }
    function getPassageHTML(que) {
        if(que[12] && REFORMED_PASSAGES) {
            var indexId = REFORMED_PASSAGES.findIndex(function(passage) {
                return passage.pid == que[12];
            });
            if(indexId > -1) {
                return `
                <p>${REFORMED_PASSAGES[indexId].data[que[11]]}</p>`;
            }
        }
        return ``;
    }
    function getExplanationHTML(que) {
        if (que[6]) {
            return `
                <div class="Ts_ques_explanation" style="font-size: 22px">
                    <h3>Explanation:</h3>
                    <p>${que[6]}</p>
                </div>`;
        }
        return ``;
    }
    function appendToCurrent(html) {
        html = `<div id="jj_${data_element_id}">${html}</div>`
        $(`#data_elements`).append(html);
        data_element_id += 1;
    }
    function appendOptionToCurrent(que) {
        /*
            Here "margin" & "margin-bottom" is explicity set to auto to override, the already defined counterpart in css.
            In css it is written to be a part of true "ul", "li" family.
            But here to keep the design consistent with original UI, html tags had been kept same, but each "ul" can now have only 1 "li".
            This creates unnecessary spacing, which is why it is overwritten.
            It is done so that, each option can have an individual "jj_id", in order to get automatically broken while generating pdf.
        */
        for (var idx_opt = 0; idx_opt < que[3].length; ++idx_opt) {
            var opt_class = "";
            var option_tag = "";
            if (USER_REPORT_PDF) {
                opt_class = (que[4].indexOf(idx_opt) > -1) ? 'ts_right_ans' : ((que[1] == 0) && (que[5].indexOf(String(idx_opt)) > -1) ? 'ts_wrong_ans' : '');
                option_tag = (opt_class == '') ? '' : (opt_class == 'ts_right_ans' ? `<span class="solution_right_ans">Correct Answer</span>` : `<span class="solution_wrong_ans">Wrong Answer</span>`);
            }
            var html = `
                <ul class="Ts_solution_list" style="margin: auto;">
                    <li class="${opt_class}" style="margin-bottom: auto;font-size: 22px;text-align: justify;">
                        <span class="solution_nob">(${idx_opt + 1})</span><span class="TsSolution_Ans">${que[3][idx_opt]}</span>
                        ${option_tag}
                    </li>
                </ul>`;
            appendToCurrent(bypassCROSSORIGIN(html));
        }
    }
    //***************************************************************
    //***************************************************************
    $.each(json_data, function (idx_sec, sec_data) {
        // No need to write section name if its a continuation of same section in next file. Section continuation is marked by variable: SECTION_CONTINUATION_SKIP_CODE
        if (sec_data[0] != SECTION_CONTINUATION_SKIP_CODE) {
            var html = getNewSectionHeading(sec_data[0]);
            // Attach additional space between sections
            if (idx_sec > 0) {
                html = `<br><br><br>${html}`
            }
            appendToCurrent(html);
        }
        $.each(sec_data[1], function (idx_que, que) {
            var html_que = "";
            // Question Number
            html = `<h3 class="ques_heading_nob" style="font-size: 32px;">Question ${que[0]}:</h3>`;
            appendToCurrent(html);
            // Iframe
            html = getIFrameHTML(que);
            appendToCurrent(html);
            // Passage
            html = getPassageHTML(que);
            appendToCurrent(html);
            // qstring
            html = `<div style="font-size: 23px;text-align: justify;">
                        <p>${que[2]}</p>
                    </div>`;
            appendToCurrent(bypassCROSSORIGIN(html));
            // options with user input highlight
            appendOptionToCurrent(que);
            if (USER_REPORT_PDF) {
                // explanation
                html = getExplanationHTML(que);
                appendToCurrent(bypassCROSSORIGIN(html));
            }
        });
    });
    document.getElementById("progress_bar").style.width = "10%";
    generatePDFElementcallback(String(iframe_count), data_element_id);
}

function generatePDFElementcallback(iframe_count, total_data_elements) {
    var current_val = $("#iframe_count").html();
    console.log(`current_val: ${current_val}  |||   iframe_count: ${iframe_count}`)
    if (current_val != iframe_count) {
        setTimeout(function () { generatePDFElementcallback(iframe_count, total_data_elements); }, 10);
    }
    else {
        document.getElementById("progress_bar").style.width = "20%";
        generatePDFElement(total_data_elements);
    }
}

function generatePDFElement(total_data_elements) {
    // pdf_element_id index count starts from 0
    var pdf_element_id = -1;
    console.log('Page max height:', MAX_PDF_PAGE_HTML_ELEMENT_HEIGHT);

    function genNewPdfPage() {
        pdf_element_id += 1
        var wrapped_html = `
                    <div id="pdf_element_${pdf_element_id}">
                        <div class="ts_ques_detail">
                        </div>
                        ${generatePageFooter()}
                    </div>`;
        $(`#pdf_elements`).append(wrapped_html);
    }
    function appendToCurrentPage(obj) {
        // Remove onload attribute for iframe
        if (obj.find("iframe").length) {
            obj.find("iframe").removeAttr("onload");
            console.log("removed 'onload' from iframe");
        }
        var obj_height = obj.height();
        var curr_height = $(`#pdf_element_${pdf_element_id}`).height();
        if (curr_height + obj_height > MAX_PDF_PAGE_HTML_ELEMENT_HEIGHT) {
            console.log(`page ${pdf_element_id} height is:`, curr_height);
            genNewPdfPage();
        }
        $(`#pdf_element_${pdf_element_id} .ts_ques_detail`).append(obj.html());
    }
    // Generate report page only if its first file
    if(CURR_PDF_FILE_INDEX == 0 && USER_REPORT_PDF) {
        genNewPdfPage();
        appendToCurrentPage($('#report_page'));
    }
    // Generate PDF element for normal questions page
    genNewPdfPage();
    for (var data_element_id = 0; data_element_id < total_data_elements; data_element_id++) {
        var obj = $(`#jj_${data_element_id}`);
        appendToCurrentPage(obj);
    }
    // Clear the old content, and give slight time gap for DOM update, then start the "genPdf" callback.
    setTimeout(function () {
        // Clean unrequired DOM
        $('#report_page').html('');
        $('#data_elements').html('');
        genPdf(pdf_element_id+1);
    }, 1000);
}


function genPdf(total_pdf_pages) {
    // Page index count starts from 1
    var pdf = new jsPDF('p', 'pt', 'a4');
    var current_progress = 30;
    document.getElementById("progress_bar").style.width = `${current_progress}%`;
    var progress_step_counter = Math.ceil((100-current_progress)/(total_pdf_pages));
    // Get original a4 dimensions to be used later
    var page_width = pdf.internal.pageSize.getWidth();
    var page_height = pdf.internal.pageSize.getHeight();
    var margin = 10;
    //***************************************************************
    function normalizeFooter(obj_id) {
        if ($(obj_id).height() < MAX_PDF_PAGE_HTML_ELEMENT_HEIGHT) {
            var extra_height_needed = Math.floor(MAX_PDF_PAGE_HTML_ELEMENT_HEIGHT - $(obj_id).height());
            $(`${obj_id} .pdf_footer`).prepend(`<div style="min-height: ${extra_height_needed}px;"></div>`);
        }
    }
    // Fotter has to be normalized as pages are appended
    perPageCallback(1);
    //***************************************************************
    function perPageCallback(curr_pdf_page) {
        if (curr_pdf_page > total_pdf_pages) {
            $('#pdf_elements').html('');
            $('#iframe_count').html('0');
            if (REFORMED_DATA.length == 1) {
                var file_name = `${FILE_NAME_PREFIX}.pdf`;
                console.log('saved file:', file_name);
                $('#page_count').html(`Process completed. Total ${REFORMED_DATA.length} file generated.`)
                pdf.save(file_name);
            } else {
                var file_name = `${FILE_NAME_PREFIX}_${CURR_PDF_FILE_INDEX+1}.pdf`;
                console.log('saved file:', file_name);
                pdf.save(file_name);
                CURR_PDF_FILE_INDEX += 1;
                // Don't stop until all files are rendered
                if (CURR_PDF_FILE_INDEX < REFORMED_DATA.length) {
                    sessionStorageDumpData();
                    location.reload();
                } else {
                    sessionStorage.removeItem(SESSION_STORE_KEY_NAME);
                    $('#page_count').html(`Process completed. Total ${REFORMED_DATA.length} files generated.`)
                    console.log('>> Session data cleaned after 100% progress');
                    
                }
            }
        } else {
            var obj_id = `#pdf_element_${curr_pdf_page-1}`;
            normalizeFooter(obj_id);
            html2canvas($(obj_id)[0], { useCORS: true }).then(function (canvas) {
                // Generate pdf
                canvas.getContext('2d');
                console.log(canvas.height + "  " + canvas.width);
                var imgData = canvas.toDataURL("image/jpeg", 1.0);
                if (curr_pdf_page > 1) {
                    pdf.addPage();
                }
                pdf.addImage(imgData, 'JPG', margin, margin, page_width - margin * 2, page_height - margin * 2);
                // Update Counter
                current_progress += progress_step_counter;
                document.getElementById("progress_bar").style.width = `${Math.min(100, current_progress)}%`;
                // Initiate callback
                perPageCallback(curr_pdf_page + 1);
            });
        }
    }
}


function getReportPage() {
    return `
    <div class="test_report_start">
        <div class="container">
            <div class="row test_perform">
                <h3 class="tst_report_pr_heading">My Performance</h3>
                <div class="col-xs-12 col-sm-12 col-md-12 test_report_deatils">
                    <h3 class="report_exam_name_heading" id="2500"></h3>
                    <div class="test_report_marks_nob">
                        <div class="test_report_marks">
                            <h3><span id="2503"></span>/<span id="2506"></span></h3>
                            <p>Score</p>
                        </div>
                        <div class="test_report_marks">
                            <h3><span id="2509"></span>%</h3>
                            <p>Accuracy</p>
                        </div>
                        <div class="test_report_marks">
                            <h3><span id="2512"></span>/<span id="2515"></span></h3>
                            <p>AIR</p>
                        </div>
                        <div class="test_report_marks">
                            <h3><span id="2518"></span>%</h3>
                            <p>Percentage</p>
                        </div>
                        <div class="test_report_marks">
                            <h3><span id="2521"></span>%</h3>
                            <p>Percentile</p>
                        </div>
                    </div>
                    <div class="test_report_ques_atmpt">
                        <div class="ques_atmpt_detail ques_atmpt_seprator">
                            <h4>Attempted</h4>
                            <p><span id="2524"></span> out of <span id="2527"></span></p>
                        </div>
                        <div class="ques_atmpt_detail ques_atmpt_seprator">
                            <h4>Correct</h4>
                            <p><span id="2530"></span> out of <span id="2533"></span></p>
                        </div>
                        <div class="ques_atmpt_detail ques_atmpt_seprator">
                            <h4>Incorrect</h4>
                            <p><span id="2536"></span> out of <span id="2539"></span></p>
                        </div>
                        <div class="ques_atmpt_detail ques_atmpt_seprator">
                            <h4>Not Attempted</h4>
                            <p><span id="2542"></span></p>
                        </div>
                        <div class="ques_atmpt_detail ques_atmpt_seprator">
                            <h4>Not Visited</h4>
                            <p><span id="2545"></span></p>
                        </div>
                        <div class="ques_atmpt_detail">
                            <h4>Time Taken/Ques</h4>
                            <p><span id="2548"></span></p>
                        </div>
                    </div>
                </div>
            </div>
            <div class="row report_analysis">
                <div class="col-xs-12 col-sm-4 col-md-4">
                    <div class="test_join_student">
                        <div class="report_leader">
                            <h4>Leaderboard</h4>
                        </div>
                        <div id="2551">
                        </div>
                    </div>
                </div>
                <div class="col-xs-12 col-sm-8 col-md-8">
                    <div class="ts_report_first">
                        <div class="test_series_score">
                            <div class="series_score_heading">
                                <div class="ts_repo_left_part">
                                    <h4>Scorecard</h4>
                                </div>
                            </div>
                            <div class="test_series_marks">
                                <table class="table tst_marks_table">
                                    <thead>
                                        <tr>
                                            <th>Section Name</th>
                                            <th>Total</th>
                                            <th>Attempted</th>
                                            <th>Correct</th>
                                            <th>Accuracy</th>
                                        </tr>
                                    </thead>
                                    <tbody id="2554">
                                    </tbody>
                                </table>
                            </div>
                        </div>
                        <div class="test_series_score test_series_score_space">
                            <div class="series_score_heading">
                                <h4>Comparison</h4>
                            </div>
                            <div class="series_best_score">
                                <p>Best Score - <span id="2557"></span>&nbsp;|&nbsp;
                                    Avg. Score - <span id="2560"></span>&nbsp;|&nbsp;Your
                                    Score - <span id="2563"></span></p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
    `
}

function bypassCROSSORIGIN(html) {
    var all = html.replace('img', 'img crossorigin = "anonymous"');
    return all;
    // var parser = new DOMParser();
    // var htmlDoc = parser.parseFromString(html, 'text/html');
    // var documents = htmlDoc.documentElement;
    // for(var i=0; i<documents.getElementsByTagName('img').length; i++){
    //     documents.getElementsByTagName('img')[0].crossorigin = "anonymous";
    // }
    // return documents.body;
}