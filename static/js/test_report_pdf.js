/*
This is a really beautiful and magical piece of code, written after non-stop codig of 19 hrs and around 150 progressive attempts.
The output of those 150 attempts are preserved for historical significance --- for me of-course :)
It makes me believe that there is a higher good, that we can all touch with our continuous efforts.
*/


var MAX_PDF_PAGE_HTML_ELEMENT_HEIGHT = 1800;

function pdf_init() {
    report_id = location.pathname.split('/')[3];
    url_report_page = "/api/v1/testapp/testreport/" + report_id
    url_questions_page = "/api/v1/mytests/test_report_data_for_pdf?rid=" + report_id;
    $.getJSON(url_report_page, function (json_data) {
        report_page_updates(json_data);
        $.getJSON(url_questions_page, function (json_data) {
            generateQuestionsHTML(json_data);
        });
    });
}

function report_page_updates(json_data) {
    function nu_ex(arg) {
        return isNaN(arg) ? 0 : arg;
    }
    function min_converter(sec_) {
        var min = Math.floor(sec_/60);
        var sec = Math.floor(sec_ - (min*60));
        return min + " Min " + ((sec>0) ? sec + " Sec": "");
    }

    report_data = json_data;
    var your_data = [];
    var topper_data = [];
    var comparison_data = {}
    var a = b = c = d = e = f = g = h = hh = hhh = 0;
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
        html = ""
        $.each(report_data.leaderboard, function(index, lead) {
            html += `
            <div class="student_report_name">
                <div class="student_report_nob">
                    <p>${index+1}</p>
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
        html = "";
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
        obj.style.height = obj.contentWindow.document.body.scrollHeight + 10 + 'px';
        obj.style.width = obj.contentWindow.document.body.scrollWidth + 10 + 'px';
        $("#iframe_count").html(parseInt($("#iframe_count").html()) + 1);
}

function generatePageFooter() {
    return `<div class="pdf_footer">
                <div style="margin: auto; width: 40%;">
                    <div style="display:table;">
                        <span style="display:table-cell; vertical-align:middle;">
                            &nbsp;<img src="/static/images/200x70.png" class="img-responsive" alt="logo"><br>
                            <span style="font-size: 60%">Copyright © 2018 EduGorilla Community Pvt. Ltd.</span>
                        </span>
                        &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;
                        <span style="display:table-cell; vertical-align:middle;">
                            <img src="/static/images/mail_15.png">&nbsp;hello@edugorilla.com
                            <br>
                            <img src="/static/images/url_15.png">&nbsp;https://testseries.edugorilla.com/
                        </span>
                </div>
                </div>
            </div>
            `
}

function generateQuestionsHTML(json_data) {
    // Member variables
    var data_element_id = 0;
    var iframe_count = 0;
    //***************************************************************
    //***************************************************************
    // Member functions
    function getNewSectionHeading(sec_name) {
        return `
            <div class="ts_repo_heading" style="background: #ed413f;">
                <h2 style="color: black;">${sec_name}</h2>
            </div>`;
    }
    function getIFrameHTML(que, callback) {
        if (que[8]) {
            iframe_count += 1;
            return `
                <iframe src="/static/media/qdump/${que[7]}/${que[8]}" onload="postIframeAction(this)">
                    <p>Your browser does not support iframes.</p>
                </iframe><br><br>`;
        }
        return ``;
    }
    function getExplanationHTML(que) {
        if (que[6]) {
            return `
                <div class="Ts_ques_explanation">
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
            var opt_class = (que[4].indexOf(idx_opt) > -1) ? 'ts_right_ans' : ((que[1] == 0) && (que[5].indexOf(String(idx_opt)) > -1) ? 'ts_wrong_ans' : '');
            var option_tag = (opt_class == '') ? '' : (opt_class == 'ts_right_ans' ? `<span class="solution_right_ans">Correct Answer</span>` : `<span class="solution_wrong_ans">Wrong Answer</span>`);
            html = `
                <ul class="Ts_solution_list" style="margin: auto;">
                    <li class="${opt_class}" style="margin-bottom: auto;">
                        <span class="solution_nob">(${idx_opt + 1})</span>
                        &nbsp;
                        <span class="TsSolution_Ans">${que[3][idx_opt]}</span>
                        ${option_tag}
                    </li>
                </ul>`;
            appendToCurrent(html);
        }
    }
    //***************************************************************
    //***************************************************************
    $.each(json_data, function (idx_sec, sec_data) {
        if (idx_sec > 0) {
            return;
        }
        html = getNewSectionHeading(sec_data[0]);
        appendToCurrent(html);
        $.each(sec_data[1], function (idx_que, que) {
            if (idx_que > 10) {
                return;
            }
            html_que = "";
            // Question Number
            html = `<h3 class="ques_heading_nob">Question ${que[0]}:</h3>`;
            appendToCurrent(html);
            // Iframe
            html = getIFrameHTML(que);
            appendToCurrent(html);
            // qstring
            html = `<p>${que[2]}</p>`;
            appendToCurrent(html);
            // options with user input highlight
            appendOptionToCurrent(que);
            // explanation
            html = getExplanationHTML(que);
            appendToCurrent(html);
        });
    });
    document.getElementById("myBar").style.width = "10%";
    generatePDFElementcallback(String(iframe_count), data_element_id);
}

function generatePDFElementcallback(iframe_count, total_data_elements) {
    current_val = $("#iframe_count").html();
    console.log(`current_val: ${current_val}  |||   iframe_count: ${iframe_count}`)
    if (current_val != iframe_count) {
        setTimeout(function () { generatePDFElementcallback(iframe_count, total_data_elements); }, 10);
    }
    else {
        document.getElementById("myBar").style.width = "20%";
        generatePDFElement(total_data_elements);
    }
}

function generatePDFElement(total_data_elements) {
    var pdf_element_id = -1;
    console.log('Page max height:', MAX_PDF_PAGE_HTML_ELEMENT_HEIGHT);

    function genNewPdfPage() {
        pdf_element_id += 1
        wrapped_html = `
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
    // Generate PDF element
    genNewPdfPage();
    for (var data_element_id = 0; data_element_id < total_data_elements; data_element_id++) {
        obj = $(`#jj_${data_element_id}`);
        appendToCurrentPage(obj);
    }
    // Give time for DOM update
    setTimeout(function () { genPdf(pdf_element_id) }, 1000);
}


function genPdf(total_pdf_elements) {
    pdf = new jsPDF('p', 'pt', 'a4');
    var current_progress = 30;
    document.getElementById("myBar").style.width = `${current_progress}%`;
    var progress_step_counter = Math.ceil((100-current_progress)/(total_pdf_elements+1));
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
    /*
    Follow the below algo:
        1. Append footer to the first page
        2. Normalize all footer that would be appended
        2. Render first page with height dimenion as of original HTML to prevent unusual elongation.
            Also its safe to do so, because it has to end in 1 page only, unlike other data elements
        3. Start the callbakk for remaining pages
    */
    obj_id = '#report_page'
    $(obj_id).append(generatePageFooter());
    normalizeFooter(obj_id);
    html2canvas($(obj_id)[0], { allowTaint: true }).then(function (canvas) {
        canvas.getContext('2d');
        console.log(canvas.height + "  " + canvas.width);
        var imgData = canvas.toDataURL("image/jpeg", 1.0);
        pdf.addImage(imgData, 'JPG', margin, margin, page_width - margin * 2, page_height - margin * 2);
        perPageCallback(0);
    });
    //***************************************************************
    function perPageCallback(curr_pdf_page) {
        if (curr_pdf_page > total_pdf_elements) {
            console.log('saved');
            pdf.save("report.pdf");
            // Delete extra elements
            $(`#data_elements`).html("");
        } else {
            obj_id = `#pdf_element_${curr_pdf_page}`;
            normalizeFooter(obj_id);
            html2canvas($(obj_id)[0], { allowTaint: true }).then(function (canvas) {
                // Generate pdf
                canvas.getContext('2d');
                console.log(canvas.height + "  " + canvas.width);
                var imgData = canvas.toDataURL("image/jpeg", 1.0);
                pdf.addPage();
                pdf.addImage(imgData, 'JPG', margin, margin, page_width - margin * 2, page_height - margin * 2);
                // Update Counter
                current_progress += progress_step_counter;
                document.getElementById("myBar").style.width = `${Math.min(100, current_progress)}%`;
                // Initiate callback
                perPageCallback(curr_pdf_page + 1);
            });
        }
    }
}