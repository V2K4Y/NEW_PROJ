(function() {
    TestSeries.config([
        "$locationProvider",
        function($locationProvider) {
            $locationProvider.html5Mode(true);
        }
    ]);

    TestSeries.run([
        "$rootScope",
        "$sce",
        function($rootScope, $sce) {
            $rootScope.toTrustedHTML = function(html) {
                return $sce.trustAsHtml(html);
            };

            $rootScope.min_converter = function(sec_) {
                var min = Math.floor(sec_ / 60);
                var sec = Math.floor(sec_ - min * 60);
                return min + " " + $rootScope.vernacularStaticTextContent['time_text'][0] + " " + (sec > 0 ? sec + " " + $rootScope.vernacularStaticTextContent['time_text'][1] : "");
            };

            $rootScope.convertHMS = function(value) {
                const sec = parseInt(value, 10); // convert value to number if it's string
                let hours   = Math.floor(sec / 3600); // get hours
                let minutes = Math.floor((sec - (hours * 3600)) / 60); // get minutes
                let seconds = sec - (hours * 3600) - (minutes * 60); //  get seconds
                // add 0 if value < 10
                if (hours   < 10) {hours   = "0"+hours;}
                if (minutes < 10) {minutes = "0"+minutes;}
                if (seconds < 10) {seconds = "0"+seconds;}
                return ((hours > 0 ? hours+':' : "") +minutes+':'+seconds); // Return is HH : MM : SS
            }
            $rootScope.convertHMS_long = function(value) {
                const sec = parseInt(value, 10); // convert value to number if it's string
                let hours   = Math.floor(sec / 3600); // get hours
                let minutes = Math.floor((sec - (hours * 3600)) / 60); // get minutes
                let seconds = sec - (hours * 3600) - (minutes * 60); //  get seconds
                // add 0 if value < 10
                if (hours   < 10) {hours   = "0"+hours;}
                if (minutes < 10) {minutes = "0"+minutes;}
                if (seconds < 10) {seconds = "0"+seconds;}
                return ((hours > 0 ? hours+" "+$rootScope.vernacularStaticTextContent['time_text'][2]+" " : "") +minutes+" "+$rootScope.vernacularStaticTextContent['time_text'][3]+" "+seconds + " "+$rootScope.vernacularStaticTextContent['time_text'][4]); // Return is HH : MM : SS
            }
        }
    ]);

    TestSeries.filter("ucwords", function() {
        return function(input) {
            if (input) {
                input = input.replace("_", " ");
                input = input.toLowerCase().replace(/\b[a-z]/g, function(letter) {
                    return letter.toUpperCase();
                });
            }
            return input;
        };
    });
    TestSeries.filter("ceil", function() {
        return function(input) {
            return Math.ceil(input);
        };
    });
    TestSeries.directive("iframeSetDimensionsOnload", [
        function() {
            return {
                restrict: "A",
                link: function(scope, element, attrs) {
                    element.on("load", function() {
                        var iFrameHeight =
                            element[0].contentWindow.document.body.scrollHeight + "px";
                        var iFrameWidth = "100%";
                        element.css("width", iFrameWidth);
                        element.css("height", iFrameHeight);

                        var documents = element[0].contentWindow.document;
                        var head = documents.head;
                        var style = documents.createElement("style");
                        style.type = "text/css";
                        var css =
                            "body {-webkit-user-select: none; -moz-user-select: -moz-none; -ms-user-select: none; user-select: none;}";
                        if (style.styleSheet) {
                            style.styleSheet.cssText = css;
                        } else {
                            style.appendChild(documents.createTextNode(css));
                        }
                        head.appendChild(style);

                        var body = documents.body;

                        var scriptObj = documents.createElement("script");
                        scriptObj.type = "text/javascript";
                        var script_data =
                            'document.addEventListener("contextmenu", event => event.preventDefault()); document.onkeydown = function(a){if(a.keyCode == 123){return false;} else if(a.ctrlKey && a.shiftKey && a.keyCode == 73){return false;} else if (a.ctrlKey && a.keyCode == 73){return false;} else if (a.ctrlKey && a.keyCode == 80){return false;}};';
                        scriptObj.innerHTML = script_data;
                        body.appendChild(scriptObj);
                    });
                }
            };
        }
    ]);

    TestSeries.controller("TestReportCtrl", [
        "$scope",
        "$http",
        "$location",
        "$timeout",
        "$rootScope",
        "$compile",
        function($scope, $http, $location, $timeout, $rootScope, $compile) {
            $scope.full_screen_opened = false;
            $scope.ajaxLoading = false;
            $scope.reviewed = true;
            $scope.show_one = true;
            $scope.report_data = {};
            $scope.user = {};
            $scope.secdata = [];
            $scope.wastedMinutes = 0;
            $scope.your_data = [];
            $scope.show_data = [];
            $scope.p_analytics_data = [];
            $scope.show_single_data = [];
            $scope.topper_data = [];
            var a = (b = c = d = e = f = g = h = hh = hhh = 0);
            $scope.comparison_data = {};
            $scope.active_class = "Overall";
            $scope.current_index = 0;
            $scope.current_sec = 0;
            $scope.sec_home = [];
            $scope.user_name = "My";
            $scope.sec_id;
            $scope.sec_name;
            $scope.showReport = false;
            $scope.reportType = "";
            $scope.commentBox = "";
            $scope.errorMSG = "";
            $scope.reportOn = false;
            $rootScope.vernacularStaticTextContent = null;
            $scope.postReview = {
                status: true,
                msg: null
            };
            $scope.test_mode = false;
            $scope.ongoingDownloadPDF = false;
            $scope.quality_checked_data = {};
            $scope.current_question_qc_checked = false;
            $scope.question_passed_data = {};
            $scope.dtc_question_origin_source_location_q_ids = {};
            $scope.current_question_qp_checked = false;
            $scope.qc_btn_disabled = false;
            $scope.qc_username = null;
            $scope.qc_screenshots = new FormData();
            $scope.review_screenshots = new FormData();
            $scope.failSCindex = 0;
            $scope.reviewSCindex = 0;
            $scope.question_source_location = false;
            $scope.question_difficulty_list = {
                "0": ["Easy", "success"],
                "1": ["Medium", "primary"],
                "2": ["Hard", "danger"],
            };
            $scope.is_priveledged_client = WHITELABEL_PRIVILEDGE_CLIENT;
            /* Assigning Default values to remove NaN */
            $scope.your_data["Overall"] = {
                accuracy: 0,
                attempted: 0,
                avg_time: 0,
                correct: 0,
                incorrect: 0,
                not_attempted: 0,
                not_visited: 0,
                percentage: 0,
                percentile: 0.0,
                total_questions: 0,
                total_score: 0,
                your_score: 0
            };
            $scope.textDirectionCSS = ['15'].includes(getLanguageCode()) ? 'rtl' : 'ltr';
            // Hiding report button for clients
            let hide_report_portals = ['cevtest.com', 'passkarlo.com', 'elfacademia.com', 'solveinfinite.com', 'praxi.paramesthin.com']
            $scope.hideReportButton = hide_report_portals.includes(location.host) ? true : false;
            $scope.hide_view_solution_section = location.host === 'skillio.online';
            $('body').on('language_set', function() {
                $scope.textDirectionCSS = ['15'].includes(getLanguageCode()) ? 'rtl' : 'ltr';
                getVernacularTextContent(getLanguageCode());
            });
            $scope.load = function() {
                getVernacularTextContent(getLanguageCode());
                if ($location.search().render == 'test_mode') {
                    $scope.test_mode = true;
                }
                if ($location.search().user) {
                    $scope.user_name = decodeURI($location.search().user) + "'s";
                }
                $scope.get_test_details(
                    "GET",
                    "/api/v1/testapp/testreport/" + location.pathname.split("/")[3]
                );
                if (!$scope.test_mode) {
                    jQuery(document).ready(function(b) {
                        b(document).on("contextmenu", function(a) {
                            a.preventDefault()
                        });
                        b(window).on("keydown", function(a) {
                            if (123 == a.keyCode || a.ctrlKey && a.shiftKey && 73 == a.keyCode || a.ctrlKey && 73 == a.keyCode || a.ctrlKey && a.keyCode == 80) return !1
                        })
                        b('body').css({
                            '-webkit-user-select': 'none',
                            '-moz-user-select': '-moz-none',
                            '-ms-user-select': 'none',
                            'user-select': 'none'
                        });
                    });
                }
            };

            let checkRightButton = function () {
                $timeout(function(){
                    let slideAmount = $(".NwQs_ExamName_scroll")[0].children[0].offsetWidth;
                    if($(".NwQs_ExamName_scroll")[0].clientWidth < $(".NwQs_ExamName_scroll")[0].scrollWidth) {
                        $(".right-NwQs_paddle").css('display', 'block');
                    }
                    $('.right-NwQs_paddle').click(function(event) {
                        event.preventDefault();
                        $('.NwQs_ExamName_scroll').animate($scope.textDirectionCSS === 'rtl' ? {scrollLeft: `-=${slideAmount}px`} : {scrollLeft: `+=${slideAmount}px`}, "slow");
                    });
                    $('.left-NwQs_paddle').click(function(event) {
                        event.preventDefault();
                        $('.NwQs_ExamName_scroll').animate($scope.textDirectionCSS === 'rtl' ? {scrollLeft: `+=${slideAmount}px`} : {scrollLeft: `-=${slideAmount}px`}, "slow");
                    });
                    $('.NwQs_ExamName_scroll').scroll(function() {
                        let scroll_left = $scope.textDirectionCSS === 'rtl' ? Math.abs($('.NwQs_ExamName_scroll')[0].scrollLeft) : $('.NwQs_ExamName_scroll')[0].scrollLeft
                        if (scroll_left > 0) {
                            $('.left-NwQs_paddle').css('display', 'block');
                        }
                        else {
                            $('.left-NwQs_paddle').css('display', 'none');
                        }

                        if ($('.NwQs_ExamName_scroll')[0].scrollWidth > scroll_left + $('.NwQs_ExamName_scroll')[0].clientWidth) {
                            $('.right-NwQs_paddle').css('display', 'block');
                        }
                        else {
                            $('.right-NwQs_paddle').css('display', 'none');
                        }
                    });
                }, 500);
            }

            function generate_single_question_html(single_question, index, q_class, passage) {
                let html = `
                    <div class="${q_class}">
                        <div class="Ts_ques_solution">
                            <div class="col-xl-12 col-lg-12 col-md-12 col-sm-12" style="padding:0;${$scope.textDirectionCSS === 'rtl' ? 'display:flex' : '' }">
                                <div class="col-xl-6 col-lg-6 col-md-6 col-sm-6" style="padding:0;">
                                    <h3 class="mt-3"><span>${$scope.vernacularStaticTextContent['no_show'][3]}</span><span> ${index + 1}:</span></h3>
                                </div>`;

                if (single_question[11]) {
                    html += `
                        <div class="col-xl-6 col-lg-6 col-md-6 col-sm-6 Ques_attemptTime">
                            <h4 class="TS_timerWatch">
                                <span>${$scope.convert_to_timer(single_question[11])}</span>
                            </h4>
                        </div>`;
                }
                html += '</div>';

                if (single_question[8]) {
                    html += `
                        <div>
                            <iframe src="${'static/media/qdump/' + single_question[7] + '/' + single_question[8] }" width="100%">
                                <p>${$scope.vernacularStaticTextContent['show_single_data'][0]}</p>
                            </iframe>
                        </div>`;
                }

                if (single_question[14]) {
                    html += `
                        <div dir="${$scope.textDirectionCSS}">
                            <p>${passage}</p>
                        </div>`;
                }

                html += `
                    <div dir="${$scope.textDirectionCSS}">
                        <span class="question_class">${single_question[2]}</span>
                    </div>`;
                
                html += `<ul class="Ts_solution_list" dir="${$scope.textDirectionCSS}">`;
                if (single_question[10] == 1 || single_question[10] == 3) {
                    single_question[3].forEach(function(ans, ans_index) {
                        let ans_class = '';
                        if (ans_index == single_question[4][0]) ans_class = 'ts_right_ans';
                        else if (single_question[1]==0 && single_question[5]) {
                            if (ans_index.toString()==single_question[5][0]) {
                                ans_class = 'ts_wrong_ans';
                            }
                        }
                        html += `
                        <li class="${ans_class}">
                            <span class="solution_nob">(${$scope._toString(ans_index)})</span>&nbsp;<span class="TsSolution_Ans">${ans}</span>`;
                        if (ans_index == single_question[4][0]) {
                            html += `<span class="solution_right_ans">${$scope.vernacularStaticTextContent['show_single_data'][1]}</span>`;
                        }
                        else if (single_question[1]==0 && single_question[5][0]) {
                            if (ans_index.toString()==single_question[5][0]) {
                                html += `<span class="solution_wrong_ans">${$scope.vernacularStaticTextContent['show_single_data'][2]}</span>`;
                            }
                        }
                        if (single_question[5]) {
                            if (ans_index == single_question[5][0]) {
                                html += `<span class="your_ans_tag">${$scope.vernacularStaticTextContent['show_single_data'][3]}</span>`;
                            }
                        }
                        html += '</li>';
                    });
                } else if (single_question[10] == 2) {
                    single_question[3].forEach(function(ans, ans_index) {
                        html += `<li class="${$scope.check_right_wrong_ans_class(ans_index, single_question[4], single_question[5])}">`;
                        html += `<span class="solution_nob">(${$scope._toString(ans_index)})</span>&nbsp;<span class="TsSolution_Ans">${ans}</span>`;
                        if ($scope.check_right_wrong_ans_class(ans_index, single_question[4], single_question[5])=='ts_right_ans') {
                            html += `<span class="solution_right_ans">${$scope.vernacularStaticTextContent['show_single_data'][1]}</span>`;
                        }
                        else if ($scope.check_right_wrong_ans_class(ans_index, single_question[4], single_question[5])=='ts_wrong_ans') {
                            html += `<span class="solution_wrong_ans">${$scope.vernacularStaticTextContent['show_single_data'][2]}</span>`;
                        }
                        if (single_question[5]) {
                            if (single_question[5].indexOf(ans_index.toString()) > -1) {
                                html += `</span><span class="your_ans_tag" ng-if=""><b>${$scope.vernacularStaticTextContent['show_single_data'][3]}</b></span>`;
                            }
                        }
                        html += `</li>`;
                    }); 
                } else if (single_question[10] == 4) {
                    if (single_question[5]) {
                        let ans_class = '';
                        if (single_question[1] == 1) {
                            ans_class = 'ts_right_ans';
                        }
                        else if (single_question[1] == 0) {
                            ans_class = 'ts_wrong_ans';
                        }
                        html += `
                            <li class="${ans_class}">
                                <span>${single_question[5][0]}</span>
                        `;
                        if (single_question[1] == 1) {
                            html += `<span class="solution_right_ans">${$scope.vernacularStaticTextContent['show_single_data'][1]}</span>`; 
                        }
                        else if (single_question[1] == 1) {
                            html += `<span class="solution_wrong_ans">${$scope.vernacularStaticTextContent['show_single_data'][2]}</span>`; 
                        }
                        html += `
                                <span class="your_ans_tag"><b>${$scope.vernacularStaticTextContent['show_single_data'][3]}</b></span>
                            </li>
                        `;
                    }
                    else if (single_question[1] == 0 || !single_question[1]) {
                        html += `<li class="ts_right_ans">`;
                        if (single_question[4][0] != single_question[4][1]) {
                            html += `<span>${$scope.vernacularStaticTextContent['show_single_data'][4]} ${single_question[4][0]} ${$scope.vernacularStaticTextContent['show_single_data'][5]} ${single_question[4][1]}</span>`;
                        }
                        else if (single_question[4][0] == single_question[4][1]) {
                            html += `<span>${single_question[4][0]}</span>`;
                        }
                        html += `<span class="solution_right_ans">${$scope.vernacularStaticTextContent['show_single_data'][1]}</span>`;
                        if (single_question[4] == single_question[5]) {
                            html += `<span class="your_ans_tag"><b>${$scope.vernacularStaticTextContent['show_single_data'][3]}</b></span>`;
                        }
                        html += `</li>`;
                    }
                } else if (single_question[10] == 5) {
                    if (single_question[5]) {
                        let ans_class = '';
                        if (single_question[1] == 1) {
                            ans_class = 'ts_right_ans';
                        }
                        else if (single_question[1] == 0) {
                            ans_class = 'ts_wrong_ans';
                        }
                        html += `
                            <li class="${ans_class}">
                                <span>${single_question[5][0]}</span>
                        `;
                        if (single_question[1] == 1) {
                            html += `<span class="solution_right_ans">${$scope.vernacularStaticTextContent['show_single_data'][1]}</span>`; 
                        }
                        else if (single_question[1] == 1) {
                            html += `<span class="solution_wrong_ans">${$scope.vernacularStaticTextContent['show_single_data'][2]}</span>`; 
                        }
                        html += `
                                <span class="your_ans_tag"><b>${$scope.vernacularStaticTextContent['show_single_data'][3]}</b></span>
                            </li>
                        `;
                    }
                    else if (single_question[1] == 0 || !single_question[1]) {
                        html += `
                            <li class="ts_right_ans">
                                <span>${single_question[4][0]}</span>
                                <span class="solution_right_ans">${$scope.vernacularStaticTextContent['show_single_data'][2]}</span>
                        `;
                        if (single_question[4] == single_question[5]) {
                            html += `<span class="your_ans_tag"><b>${$scope.vernacularStaticTextContent['show_single_data'][3]}</b></span>`;
                        }
                        html += `</li>`;
                    }
                }
                html += `</ul>`;
                
                if (single_question[6]) {
                    html += `
                        <div class="Ts_ques_explanation" dir="${single_question[13]}">
                            <h3 class="mt-3">${$scope.vernacularStaticTextContent['show_single_data'][6]}</h3>
                            <p> <span class="question_exp">${single_question[6]}</span></p>
                        </div>`;
                }
                html += '</div></div>';
                return html;
            }

            function changeProgressbarValue(value) {
                $('.progress-bar').css('width', value+'%').attr('aria-valuenow', value).text(value+'%');
            }

            $scope.show_test_data_in_full_screen = async function() {
                $('header').hide();
                $('footer').hide();
                $('.TSeries_Breadcrumb').hide();
                $('.test_report_start').hide();
                $('.test_data_full').show();
                if ($scope.full_screen_opened) return;
                let loading_html = `
                <div id="loading_bar" class="exm_reporttabcontent">
                    <div class="test_full_loading">
                        <div class="progress">
                            <div class="progress-bar progress-bar-striped active" role="progressbar" aria-valuenow="0" aria-valuemin="0" aria-valuemax="100" style="width:0%">0%</div>
                        </div>
                    </div>
                </div>
                `;
                $('.test_data_full').html(loading_html);
                let sec_load_progress_value = 0;
                for (let i=0; i<$scope.report_data.scorecard.length; i++) {
                    if ($scope.p_analytics_data[i].data.length == 0) {
                        let url = `/api/v1/mytests/submitdata?rid=${location.pathname.split("/")[3]}&sid=${$scope.report_data.scorecard[i][7]}`;
                        await $http.get(url).then(function(response) {
                            if (response.data.status) {
                                let data = response.data.result.data;
                                shuffle(data);
                                $scope.p_analytics_data[i].data = data.sec_questions;
                                $scope.p_analytics_data[i].passages = data.passages;
                                $scope.p_analytics_data[i].sol_passage = data.sol_passage;
                            }
                        });
                    }
                    sec_load_progress_value += parseFloat((10 / $scope.report_data.scorecard.length).toFixed(2));
                    changeProgressbarValue(sec_load_progress_value);
                }
                let client_features_value = getLocalStorageByName('client_features_status');
                let api_response_data = JSON.parse(client_features_value);
                let html = `
                <div id="Physics" class="exm_reporttabcontent" >
                    <div class="full_screen_btn">
                        <div>
                            <button type="button" class="btn btn-xs" onclick="exitFullSecrren()">${$scope.vernacularStaticTextContent['exit_mode_text'][0]}</button>
                            ${(api_response_data['ft_allow_test_report_pdf']) ? `<button type="button" class="btn btn-info btn-xs" onclick="printTOpdf()">${$scope.vernacularStaticTextContent['exit_mode_text'][1]}</button>` : ''}
                        </div>
                    </div>
                    <div class="full_screen_title">
                        <h2>${$scope.report_data.test_details.L5}</h2>
                    </div>
                </div>
                `;
                $('.test_data_full').append(html);
                var previous_progress = sec_load_progress_value;
                for (let i=0; i<$scope.report_data.scorecard.length; i++) {
                    let total_questions = $scope.p_analytics_data[i].data.length;
                    let curr_q_index = 0;
                    let total_q_in_sec= 25;
                    let max_q_in_sec = 0;
                    let sec_html = null;
                    let sec_class = `full_screen_sec_${i}`;
                    sec_html = `
                        <div class="${sec_class}">
                        </div>
                    `;
                    $('#Physics').append(sec_html);
                    for (let sec_class_idx=0; total_questions > 0; sec_class_idx++) {
                        max_q_in_sec = total_questions > total_q_in_sec ? total_q_in_sec : total_questions;
                        
                        sec_div_class = `full_screen_sec_${i}_div_${sec_class_idx}`;
                        if (curr_q_index == 0) {
                            sec_html = `<div class="${sec_div_class}">
                                <div class="full_screen_sec">
                                    <h3>${$scope.report_data.scorecard[i][0]}</h3>
                                </div>`
                        } else {
                            sec_html = `<div class="${sec_div_class}">`;
                        }
                        for (let q_index=curr_q_index; q_index<(max_q_in_sec + curr_q_index); q_index++) {
                            let single_question = $scope.p_analytics_data[i].data[q_index];
                            let passage = null;
                            if (single_question[14]) {
                                passage = $scope.p_analytics_data[i].passages[single_question[14]][single_question[13]];
                            }
                            let q_class = `section_${i}_q_${q_index}`;
                            let q_html = generate_single_question_html(single_question, q_index, q_class, passage);
                            sec_html += q_html;
                        }                        
                        sec_html += '</div>';
                        $(`.${sec_class}`).append(sec_html);
                        await setMathJax();
                        console.log(sec_div_class);
                        await domtoimage.toPng($(`.${sec_div_class}`)[0]).then(function (dataUrl) {
                            let img = new Image();
                            img.src = dataUrl;
                            $(`.${sec_div_class}`).html(img);
                        }).catch(function (error) {
                            console.error('oops, something went wrong!', error);
                        });
                        curr_q_index = curr_q_index + max_q_in_sec;
                        total_questions = total_questions - max_q_in_sec;
                    }
                    previous_progress += ((1/$scope.p_analytics_data.length) * 90);
                    changeProgressbarValue(previous_progress);
                }
                $scope.full_screen_opened = true;
                $('#loading_bar').hide();
                $('.full_screen_btn').show();
            }
            $scope.nu_ex = function(arg) {
                return isNaN(arg) ? 0 : arg;
            };
            $scope.buildQuestionEditHistoryUrl = function() {
                var test_id = btoa($scope.report_data.test_details.tid);
                var test_name = btoa($scope.report_data.test_details.L5);
                var sec_id = btoa($scope.sec_id);
                var q_id = btoa($scope.show_single_data[12]);
                var url = `/wl_admin/content/activity_history?page_name=test_edit_history&test_id=${test_id}&test_name=${test_name}&sec_id=${sec_id}&q_id=${q_id}`;
                window.open(url, '_blank');
            };

            $scope.setCookieForQuestionEdit = function () {
                function setCookie(cookie_name, cookie_data, validity_seconds) {
                    let date = new Date();
                    date.setTime(date.getTime() + (validity_seconds * 1000));
                    // A cookie value cannot contain semicolons, commas, or spaces. For this reason, we are using "encodeURIComponent" before saving.
                    document.cookie = `${cookie_name}=${encodeURIComponent(cookie_data)}; expires=${date.toGMTString()}; path=/wl_admin/content; domain=${window.location.hostname}; secure`;
                }

                setCookie(`qs_L5_Section`, $scope.sec_id, 600);
                setCookie(`qs_L5`, $scope.report_data.test_details.tid, 600);
                setCookie(`qs_lang_code`, $scope.show_single_data[13], 600);
                for (let key in $scope.current_l5_taxonomy_data) {
                    current_l5_taxonomy_data_key = key.split(`?`)[1];
                    if (current_l5_taxonomy_data_key === undefined) {
                        continue;
                    }
                    let qs_data = `${current_l5_taxonomy_data_key.replace('_id', '')}`.split(`=`);
                    setCookie(`qs_${qs_data[0]}`, qs_data[1], 600);
                }
                window.open(`/wl_admin/content/add_question?q_no=${$scope.show_single_data[0]}`);
            }

            $scope.renderEditQuestion = async function() {
                if ($scope.current_l5_taxonomy_data === undefined) {
                    let url = `/api/v1/generic_handler?action=get_taxonomy_data&L5_id=${$scope.report_data.test_details.tid}`;
                    await $http.get(url).then(function(response) {
                        if (response.data.status) {
                            $scope.current_l5_taxonomy_data = JSON.parse(response.data.result.data);
                            $scope.setCookieForQuestionEdit();
                        }
                    });
                } else {
                    $scope.setCookieForQuestionEdit();
                }
            }
            
            $scope.renderSingleQuestionDataInBookFormat = function() {
                let qno_passage_no = {}, sol_passage_no = {};
                if ($scope.show_data_passages){
                    if ($scope.show_single_data[14]){
                        if($scope.show_data_passages.hasOwnProperty($scope.show_single_data[14]))
                        {
                            qno_passage_no[$scope.show_single_data[14]] = 1;
                        }
                    }
                }
                if ($scope.show_data_sol_passage){
                    if ($scope.show_single_data[15]){
                        if($scope.show_data_sol_passage.hasOwnProperty($scope.show_single_data[15])) {
                            sol_passage_no[$scope.show_single_data[15]] = 1;
                        }
                    }
                }
                let json_data = JSON.stringify([{
                    "sec_id": $scope.sec_id,
                    "sec_name": $scope.sec_name,
                    "passage": $scope.show_data_passages,
                    "sec_questions": [$scope.show_single_data],
                    "sol_passage":$scope.show_data_sol_passage,
                    "qno_passage_no":qno_passage_no,
                    "sol_passage_no":sol_passage_no
                }]);
                sessionStorage.setItem("q_data", json_data);
                let url = `/admin/global_tagging?action=render_global_tag_article&lang_code=${$scope.show_single_data[13]}`;
                window.open(url, '_blank');
            };
            
            $scope.renderSectionDataInBookFormat = function() {
                let qno_passage_no = {}
                let sol_passage_no = {}
                if ($scope.show_data_passages){
                    for (let i=0; i< $scope.show_data.length; i++){
                        if (!$scope.show_data[i][14]){
                            continue
                        }
                        if($scope.show_data_passages.hasOwnProperty($scope.show_data[i][14]))
                        {
                            if (qno_passage_no.hasOwnProperty($scope.show_data[i][14])) {
                                qno_passage_no[$scope.show_data[i][14]]++;
                            }
                            else{
                                qno_passage_no[$scope.show_data[i][14]] = 1;
                            }
                        }
                    }
                }
                if ($scope.show_data_sol_passage){
                    for (let i=0; i< $scope.show_data.length; i++){
                        if (!$scope.show_data[i][15]){
                            continue
                        }
                        if($scope.show_data_sol_passage.hasOwnProperty($scope.show_data[i][15]))
                        {
                            if (sol_passage_no.hasOwnProperty($scope.show_data[i][15])) {
                                sol_passage_no[$scope.show_data[i][15]]++;
                            }
                            else{
                                sol_passage_no[$scope.show_data[i][15]] = 1;
                            }
                        }
                    }
                }
                let json_data = JSON.stringify([{
                    "sec_id": $scope.sec_id,
                    "sec_name": $scope.sec_name,
                    "passage": $scope.show_data_passages,
                    "sec_questions": $scope.show_data.sort((a, b) => a[0] - b[0]),
                    "sol_passage":$scope.show_data_sol_passage,
                    "qno_passage_no":qno_passage_no,
                    "sol_passage_no":sol_passage_no
                }]);
                let section_name_id_map = {}
                section_name_id_map[$scope.sec_id] = $scope.sec_name
                sessionStorage.setItem("section_name_id_map", JSON.stringify(section_name_id_map));
                sessionStorage.setItem("q_data", json_data);
                let lang_code = $scope.show_single_data[13];
                let url_params = new URLSearchParams(window.location.search);
                if (url_params.get('selected_language') !== null) {
                    lang_code = url_params.get('selected_language');
                }
                let url = `/admin/global_tagging?action=render_global_tag_article&view_type=chapter_view&rid=${location.pathname.split("/")[3]}&sid=${JSON.stringify([$scope.sec_id])}&lang_code=${lang_code}`;
                window.open(url, '_blank');
            };
            
            $scope.renderChapterDataInBookFormat = function() {
                let section_name_id_map = {}, all_sec_ids = [];
                for(let i=0; i < $scope.report_data.scorecard.length; i++) {
                    all_sec_ids.push($scope.report_data.scorecard[i][7]);
                    section_name_id_map[$scope.report_data.scorecard[i][7]] = $scope.report_data.scorecard[i][0];
                }
                sessionStorage.setItem("section_name_id_map", JSON.stringify(section_name_id_map));
                let lang_code = $scope.show_single_data[13];
                let url_params = new URLSearchParams(window.location.search);
                if (url_params.get('selected_language') !== null) {
                    lang_code = url_params.get('selected_language');
                }
                let url = `/admin/global_tagging?action=render_global_tag_article&view_type=chapter_view&rid=${location.pathname.split("/")[3]}&sid=${JSON.stringify(all_sec_ids)}&lang_code=${lang_code}`;
                window.open(url, '_blank');
            };

            $scope.get_test_details = function(req_method, req_url) {
                var req = {
                    method: req_method,
                    url: req_url,
                    headers: {
                        "Content-Type": "application/json"
                    }
                };

                $http(req).then(
                    function(response) {
                        if (response.data.status) {
                            $scope.report_data = response.data.result.data;
                            $scope.user = response.data.result.user;
                            $scope.sec_parent_details = $scope.report_data['sec_parent_details'];
                            $scope.sec_id_to_parent_index_mapping = {};
                            $scope.parent_index_to_sec_id_mapping = {};
                            if ($scope.sec_parent_details) {
                                $scope.show_current_parent_index = 0;
                                $scope.sec_parent_details.forEach(function (parent, parent_index) {
                                    for (let i = 0; i < parent.sub_sec.length; i++) {
                                        $scope.sec_id_to_parent_index_mapping[parent.sub_sec[i]] = parent_index;
                                        $scope.parent_index_to_sec_id_mapping[parent_index] = parent.sub_sec;
                                    }
                                });
                            }
                            $scope.global_ranking_enabled = "global_ranking_enabled" in $scope.report_data;
                            $rootScope.root_user_data = response.data.result.user;
                            for (var i = 0; i < $scope.report_data.scorecard.length; i++) {
                                $scope.p_analytics_data[i] = {
                                    name: $scope.report_data.scorecard[i][0],
                                    data: [],
                                    passages: []
                                };
                                a += $scope.report_data.scorecard[i][1];
                                b += $scope.report_data.scorecard[i][2];
                                c += $scope.report_data.scorecard[i][3];
                                d += $scope.report_data.scorecard[i][4];
                                e += $scope.report_data.scorecard[i][5];
                                f += $scope.report_data.scorecard[i][6];

                                g += $scope.report_data.comparison.topper[i][1];
                                h += $scope.report_data.comparison.topper[i][4];
                                hh += $scope.report_data.comparison.topper[i][5];
                                hhh += $scope.report_data.comparison.topper[i][2];

                                $scope.your_data[$scope.report_data.scorecard[i][0]] = {
                                    your_score: $scope.report_data.scorecard[i][1].toFixed(2),
                                    total_score: $scope.report_data.scorecard[i][2],
                                    accuracy: $scope
                                        .nu_ex(
                                            ($scope.report_data.scorecard[i][5] * 100) /
                                            $scope.report_data.scorecard[i][4]
                                        )
                                        .toFixed(2),
                                    correct: $scope.report_data.scorecard[i][5],
                                    incorrect: $scope.report_data.scorecard[i][4] -
                                        $scope.report_data.scorecard[i][5]
                                };
                                $scope.topper_data[
                                    $scope.report_data.comparison.topper[i][0]
                                ] = {
                                    score: $scope.report_data.comparison.topper[i][1].toFixed(2),
                                    total_score: $scope.report_data.comparison.topper[i][2],
                                    accuracy: $scope
                                        .nu_ex(
                                            ($scope.report_data.comparison.topper[i][5] * 100) /
                                            $scope.report_data.comparison.topper[i][4]
                                        )
                                        .toFixed(2),
                                    correct: $scope.report_data.comparison.topper[i][5],
                                    incorrect: $scope.report_data.comparison.topper[i][4] -
                                        $scope.report_data.comparison.topper[i][5]
                                };

                                $scope.sec_home[i] = $scope.report_data.scorecard[i];
                            }

                            let air_data = $scope.report_data.overall_performance.air;
                            $scope.your_data["Overall"] = {
                                your_score: a !== 0 ? a.toFixed(2) : 0,
                                total_score: b,
                                total_questions: c,
                                attempted: d,
                                correct: e,
                                not_visited: f,
                                percentile: (((air_data[1] - air_data[0]) * 100) / air_data[1]) !== 0 ? (((air_data[1] - air_data[0]) * 100) / air_data[1]).toFixed(2) : 0,
                                percentage: a > 0 ? ((a * 100) / b).toFixed(2) : 0,
                                incorrect: d - e,
                                not_attempted: c - d - f,
                                avg_time: $scope.min_converter(isFinite($scope.report_data.overall_performance.total_time / d) ?
                                    ($scope.report_data.overall_performance.total_time / d) : 0
                                ),
                                accuracy: $scope.nu_ex(((e * 100) / d)) !== 0 ? $scope.nu_ex(((e * 100) / d)).toFixed(2) : 0,
                                total_time: $scope.min_converter(isFinite($scope.report_data.overall_performance.total_time) ?
                                ($scope.report_data.overall_performance.total_time) : 0),
                            };

                            $scope.topper_data["Overall"] = {
                                score: g !== 0 ? g.toFixed(2) : 0,
                                total_score: hhh,
                                attempted: h,
                                correct: hh,
                                accuracy: $scope.nu_ex((hh * 100) / h) !== 0 ? $scope.nu_ex((hh * 100) / h).toFixed(2) : 0,
                                incorrect: h - hh,
                                total_time: $scope.min_converter(isFinite($scope.report_data.comparison.topper_timing) ?
                                ($scope.report_data.comparison.topper_timing) : 0),
                            };

                            $scope.comparison_data = {
                                you: $scope.your_data["Overall"],
                                topper: $scope.topper_data["Overall"]
                            };

                            if ($scope.report_data.test_details.rating) {
                                $scope.reviewed = false;
                            }

                            /************** Mo Engage event *************/
                            let test_name = $scope.report_data['test_details']['L5'];
                            let test_id = $scope.report_data['test_details']['tid'];
                            Moengage.track_event("view_results", {
                                "test_name": test_name,
                                "test_id": test_id,
                            });
                            Moengage.track_event("percentage_in_view_result", {
                                "test_name": test_name,
                                "test_id": test_id,
                                "percentage": $scope.your_data["Overall"].percentage,
                            });
                            /************** Mo Engage event end *************/
                        }

                        //data - scorecard
                        let scorecard = response.data.result.data.scorecard;
                        get_time_analytics(scorecard);
                        $timeout(() => {
                            let dataArray = getFormattedTimeAnalysis($scope.secdata);
                            $scope.wastedMinutes = $scope.min_converter(dataArray[2].reduce((a, b) => a + b, 0));

                            // Calculations relating to whether or not to show the time in horizontal bar graph
                            let zipped_vals = dataArray[1].map((element, index) => [element, dataArray[2][index]]);
                            let max_sum = zipped_vals.reduce((max_sum, element) => {
                                return Math.max(max_sum, element[0] + element[1])
                            }, 0);
                            let upper_limit_scale = Math.ceil(max_sum / 60);

                            let barOptions_stacked = {
                                tooltips: {
                                    enabled: false
                                },
                                hover: {
                                    animationDuration: 0
                                },
                                barThickness: 2,
                                scales: {
                                    xAxes: [{
                                        ticks: {
                                            display: true,
                                            precision: 0,
                                            beginAtZero: true,
                                            fontFamily: "'Nunito', sans-serif",
                                            fontSize: 11,
                                            reverse: $scope.textDirectionCSS === 'rtl' ? true : false
                                        },
                                        scaleLabel: {
                                            display: true
                                        },
                                        gridLines: {
                                        },
                                        stacked: true
                                    }],
                                    yAxes: [{
                                        gridLines: {
                                            display: false,
                                            color: "#fff",
                                            zeroLineColor: "#fff",
                                            zeroLineWidth: 0
                                        },
                                        ticks: {
                                            fontFamily: "'Nunito', sans-serif",
                                            fontSize: 11
                                        },
                                        stacked: true,
                                        position: $scope.textDirectionCSS === 'rtl' ? "right" : "left"
                                    }]
                                },
                                legend: {
                                    display: false,
                                },
                                animation: {
                                    onComplete: function () {
                                        let chartInstance = this.chart;
                                        let ctx = chartInstance.ctx;
                                        ctx.textAlign = "end";
                                        ctx.font = "12px Nunito";
                                        ctx.fillStyle = "#7C7C7C";

                                        Chart.helpers.each(this.data.datasets.forEach(function (dataset, i) {
                                            let meta = chartInstance.controller.getDatasetMeta(i);
                                            Chart.helpers.each(meta.data.forEach(function (bar, index) {
                                                data = $scope.convertHMS(parseFloat(dataset.data[index] * 60));
                                                let scale_to_val_conversion_factor = 0.04;
                                                if (parseFloat(dataset.data[index]) > upper_limit_scale * scale_to_val_conversion_factor) {
                                                    ctx.fillText(data, bar._model.x - 1, bar._model.y + 4);
                                                }
                                            }), this)
                                        }), this);
                                    }
                                },
                                pointLabelFontFamily: "Quadon Extra Bold",
                                scaleFontFamily: "Quadon Extra Bold",
                                maintainAspectRatio: false,
                            };

                            let ctx = document.getElementById("marksChart");
                            let chart_options_object = {
                                type: 'horizontalBar',
                                data: {
                                    labels: dataArray[0],
                                    datasets: [{
                                        data: dataArray[2].map(x => (x / 60).toFixed(2)),
                                        label: 'Time wasted',
                                        backgroundColor: "#f19292",
                                        barPercentage: 0.7
                                    }, {
                                        data: dataArray[1].map(x => (x / 60).toFixed(2)),
                                        label: 'Time Utilised',
                                        backgroundColor: "#baf1a1",
                                        barPercentage: 0.7
                                    }]
                                },
                                options: barOptions_stacked,
                            };
                            let myChart = new Chart(ctx, chart_options_object);
                            let url_params = new URLSearchParams(window.location.search);
                            if (url_params.get('view') !== 'solution') {
                                removeBaseLoader();
                            }
                        }, 500);


                        // CHARTS
                        (Chart.defaults.global.defaultFontFamily = "Nunito"),
                        '-apple-system,system-ui,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif';
                        Chart.defaults.global.defaultFontColor = "#858796";
                        Chart.defaults.global.legend.labels.usePointStyle = true;
                        // Donut chart
                        var ctx = document.getElementById("myPieChart");
                        let myPieChart = new Chart(ctx, {
                            type: "doughnut",
                            data: {
                                labels: [$rootScope.vernacularStaticTextContent['label_text'][0], $rootScope.vernacularStaticTextContent['label_text'][1], $rootScope.vernacularStaticTextContent['label_text'][2], $rootScope.vernacularStaticTextContent['label_text'][3]],
                                datasets: [{
                                    data: [
                                        $scope.your_data["Overall"].correct,
                                        $scope.your_data["Overall"].incorrect,
                                        $scope.your_data["Overall"].not_attempted,
                                        $scope.your_data["Overall"].not_visited

                                    ],
                                    backgroundColor: [
                                        "rgba(28, 200, 138, 0.75)",
                                        "rgba(231, 74, 59, 0.75)",
                                        "rgba(133, 135, 150, 0.75)",
                                        "rgba(255, 211, 36, 0.65)"
                                    ],
                                    borderColor: [
                                        "rgba(28, 200, 138, 0.9)",
                                        "rgba(231, 74, 59, 0.9)",
                                        "rgba(133, 135, 150, 0.9)",
                                        "rgba(255, 211, 36, 0.9)"
                                    ],
                                    hoverBackgroundColor: [
                                        "rgba(28, 200, 138, 0.9)",
                                        "rgba(231, 74, 59, 0.9)",
                                        "rgba(133, 135, 150, 0.9)",
                                        "rgba(255, 211, 36, 0.9)"
                                    ],
                                    hoverBorderColor: [
                                        "rgba(28, 200, 138)",
                                        "rgba(231, 74, 59)",
                                        "rgba(133, 135, 150)",
                                        "rgba(255, 211, 36)"
                                    ]
                                }]
                            },
                            options: {
                                animation: {
                                    duration: 500,
                                    easing: "easeOutQuart",
                                    onComplete: function () {
                                      var ctx = this.chart.ctx;
                                      ctx.font = ctx.font = "13px Nunito";
                                      ctx.textAlign = 'center';
                                      ctx.textBaseline = 'bottom';
                                
                                      this.data.datasets.forEach(function (dataset) {
                                
                                        for (var i = 0; i < dataset.data.length; i++) {
                                          var model = dataset._meta[Object.keys(dataset._meta)[0]].data[i]._model,
                                              total = dataset._meta[Object.keys(dataset._meta)[0]].total,
                                              mid_radius = model.innerRadius + (model.outerRadius - model.innerRadius)/2,
                                              start_angle = model.startAngle,
                                              end_angle = model.endAngle,
                                              mid_angle = start_angle + (end_angle - start_angle)/2;
                                
                                          var x = mid_radius * Math.cos(mid_angle);
                                          var y = mid_radius * Math.sin(mid_angle);
                                
                                          ctx.fillStyle = '#fff';
                                          if (i == 3){ // Darker text color for lighter background
                                            ctx.fillStyle = '#7C7C7C';
                                          }
                                          var percent = String(Math.round(dataset.data[i]/total*100)) + "%";      
                                          //Don't Display If Legend is hide or value is 0
                                          if(dataset.data[i] != 0 && dataset._meta[0].data[i].hidden != true) {
                                            // ctx.fillText(dataset.data[i], model.x + x, model.y + y);
                                            // Display percent in another line, line break doesn't work for fillText
                                            if (Math.round(dataset.data[i]/total*100) > 3)
                                                ctx.fillText(percent, model.x + x, model.y + y+10);
                                          }
                                        }
                                      });               
                                    }
                                  },
                                maintainAspectRatio: false,
                                tooltips: {
                                    backgroundColor: "rgb(255,255,255)",
                                    bodyFontColor: "#858796",
                                    borderColor: "#dddfeb",
                                    borderWidth: 1,
                                    xPadding: 15,
                                    yPadding: 15,
                                    displayColors: false,
                                    caretPadding: 10
                                },
                                legend: {
                                    display: true,
                                    position: "bottom",
                                    usePointStyle: true
                                },
                                cutoutPercentage: 55
                            }
                        });

                        $scope.refresh_charts = function() {
                            myPieChart.update();
                            myPieChart.render();
                        };

                        //SECTION WISE PERFORMANCE


                        //helper functions

                        function getFormattedTimeAnalysis(data) {
                            let secNames = [];
                            let secGoodTime = [];
                            let secBadTime = [];
                            data.forEach( (dataItem) => {
                                secNames.push(dataItem[0]);
                                secGoodTime.push(dataItem[1]);
                                secBadTime.push(dataItem[2]);
                            } )
                            return ([secNames, secGoodTime, secBadTime]);
                        }

                        const getMaxKey = (obj) => Object.keys(obj).reduce((a, b) => obj[a] > obj[b] ? a : b)

                        const getMinKey = function(obj) {
                        return Object.keys(obj).reduce(function(a, b) {
                            return obj[a] < obj[b] ? a : b
                            })
                        }

                        const normalize = function (rmin, rmax, tmin, tmax, m) {
                        let scaled_m = 0
                        if ((rmin >= 0) && (rmax >= 0) && isFinite(m)) {
                            scaled_m = (m-rmin)/(rmax-rmin) * (tmax-rmin) + tmin
                            scaled_m = scaled_m.toFixed(5)
                            }
                        return(scaled_m)
                        }



                        // funtion to get the key with max & min gScore from an object.
                        //ACCEPTS- obj, RETURNS- The key corresponding to the max value from all the keys. 
                        const getMinMaxScore = (scorecard) => {
                        let gScore = {};
                        Object.keys(scorecard).forEach( (key) => {
                            gScore[scorecard[key][0]] = 0.80 * (normalize(0,100,0,1,(scorecard[key][1]/scorecard[key][2])*100)) +
                            0.15 * (normalize(0,100,0,1,(scorecard[key][5]/scorecard[key][4])*100)) +
                            0.07 * (normalize(0,100,0,1,(scorecard[key][4]/scorecard[key][3])*100)) -
                            0.05 * (normalize(0,100,0,1,((scorecard[key][4]-scorecard[key][5])/scorecard[key][4])*100))
                        } )
                        let maxSub = getMaxKey(gScore);
                        let minSub = getMinKey(gScore);
                        let maxSubPercent = null;
                        let minSubPercent = null;
                        Object.keys(scorecard).forEach( (key) => {
                            if (scorecard[key][0] == maxSub) {
                            maxSubPercent = Math.round((scorecard[key][5]/scorecard[key][3])*100)
                            }
                            if (scorecard[key][0] == minSub) {
                            minSubPercent = Math.round(((scorecard[key][4]-scorecard[key][5])/scorecard[key][3])*100)
                            }
                        } )
                        return ([[maxSub, maxSubPercent], [minSub, minSubPercent]])
                        }

                        const getMinTime = (scorecard) => {
                        let lowestTime = {};
                        Object.keys(scorecard).forEach( (key) => {
                            lowestTime[scorecard[key][0]] = scorecard[key][8]
                        } )
                        let minTimedSub = getMinKey(lowestTime);
                        return(minTimedSub)
                        }

                        const getMaxTime = (scorecard) => {
                        let highestTime = {};
                        Object.keys(scorecard).forEach( (key) => {
                            highestTime[scorecard[key][0]] = scorecard[key][8]
                        } )
                        let maxTimedSub = getMaxKey(highestTime);
                        return(maxTimedSub)
                        }

                        $scope.bestWorstSection = getMinMaxScore(scorecard);
                        $scope.fastestSection = getMinTime(scorecard);
                        $scope.slowestSection = getMaxTime(scorecard);

                        // NEW FUNCTION - 20-3-20 - time analysis
                        function get_time_analytics (scorecard) {
                            let sec_ids = [];
                            let sec_id_and_sec_name_mapping = {};
                            scorecard.forEach( (item) => {
                                sec_ids.push(item[7]);
                                sec_id_and_sec_name_mapping[item[7]] = item[0];
                            });
                            // $scope.ajaxLoading = true;
                            let req = {
                                method: "GET",
                                url: `/api/v1/mytests/submitdata?rid=${location.pathname.split("/")[3]}&action=get_time_analysis_for_report`,
                                headers: {
                                    "Content-Type": "application/json"
                                }
                            };
            
                            $http(req).then(
                                function(response) {
                                    if (response.data.status) {
                                        let data = response.data.result.data;
                                        for (let i = 0; i < sec_ids.length; i++) {
                                            let goodtime = 0;
                                            let badtime = 0;
                                            data[sec_ids[i]].forEach((d) => {
                                                if ((d[0] === 0) || (d[0] === 1)) {
                                                    //d[1] gives time spent; d[0] = 0/1 for wrong/correct.
                                                    //have to iterate over all those sections for values individually.
                                                    goodtime = goodtime + d[1];
                                                }
                
                                                if (d[0] == null) {
                                                    badtime = badtime + d[1];
                                                }
                                            })
                                            $scope.secdata.push([sec_id_and_sec_name_mapping[sec_ids[i]], goodtime, badtime]);
                                        }
                                    }
                                },
                                function(error) {
                                    console.log("Something went wrong! Please try again later!");
                                }
                            );
                            return $scope.secdata;
                        };
            
                        

                    },
                    function(error) {
                        console.log("Something went wrong! Please try again later!");
                    }
                ).then(() => {
                    // If the page is opened from Render Test Report button in all_tests page on wl_admin then directly show 'view Solution' page
                    let q_args = new URLSearchParams(window.location.search);
                    if (q_args.get('view') === 'solution') {
                        $scope.toogle_div('close');
                    }
                }).then(() => {
                    $scope.renderCertificate = async function (certificateIndex) {
                        try {
                            const response = await $http.get('/api/v1/generic_handler?action=get_certificate_field_structure');
                            const { data } = response;

                            if (!data.status) {
                                console.error('Failed to load certificate data.');
                                return;
                            }

                            const certificateData = data.result.data[certificateIndex];
                            if (!certificateData) {
                                console.error('No certificate data found.');
                                return;
                            }

                            const imageUrl = `http://${location.host}${certificateData.certificate_image_path}`;
                            const inputFields = JSON.parse(certificateData.fields_structure);

                            const indexToDisplay = {
                                0: $scope.user.name,
                                1: `${$scope.report_data.overall_performance.air[0]}`,
                            };

                            const fields = inputFields.map((field, index) => ({
                                ...field,
                                text: indexToDisplay[index] || "",
                            }));

                            const templateImage = new Image();
                            templateImage.crossOrigin = 'anonymous';

                            templateImage.onload = () => {
                                const canvas = document.getElementById('certificate_canvas');
                                if (!canvas) {
                                    console.error('Canvas element not found.');
                                    return;
                                }
                                const ctx = canvas.getContext('2d');
                                canvas.width = templateImage.width;
                                canvas.height = templateImage.height;

                                ctx.drawImage(templateImage, 0, 0);
                                drawFields(ctx, fields);
                            };

                            templateImage.src = imageUrl;

                        } catch (error) {
                            console.error('Error fetching certificate data:', error);
                        }
                    };

                    function drawFields(ctx, fields) {
                        fields.forEach(function (field) {
                            if (field.start && field.end) {
                                const startX = field.start.x;
                                const startY = field.start.y;
                                const width = field.end.x - startX;
                                const height = field.end.y - startY;

                                const centerX = startX + width / 2;
                                const centerY = startY + height / 2;

                                wrapText(ctx, field.text, centerX, centerY, width, height, field.font, field.font_size);
                            }
                        });
                    }

                    function wrapText(ctx, text, x, y, maxWidth, maxHeight, font, fontSize) {
                        let currentFontSize = parseInt(fontSize, 10);
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'middle';
                        ctx.font = `${currentFontSize}px ${font}`;

                        const wrapLines = (context, text, maxW) => {
                            const words = text.split(' ');
                            const lines = [];
                            let line = '';

                            for (const word of words) {
                                const testLine = line ? `${line} ${word}` : word;
                                const { width } = context.measureText(testLine);
                                if (width > maxW && line) {
                                    lines.push(line);
                                    line = word;
                                } else {
                                    line = testLine;
                                }
                            }

                            if (line) lines.push(line);
                            return lines;
                        };

                        let lines = wrapLines(ctx, text, maxWidth);

                        while (currentFontSize > 10 && lines.length * currentFontSize > maxHeight) {
                            currentFontSize--;
                            ctx.font = `${currentFontSize}px ${font}`;
                            lines = wrapLines(ctx, text, maxWidth);
                        }

                        const totalHeight = lines.length * currentFontSize;
                        const startY = y - totalHeight / 2 + currentFontSize / 2;

                        lines.forEach((line, index) => {
                            ctx.fillText(line, x, startY + index * currentFontSize);
                        });
                    }

                    // Fetch certificate download status and render certificate if the certificate status is true
                    // Fetch certificate status and template index, then render if enabled
                    async function initializeCertificate() {
                        try {
                            const report_id = location.pathname.split("/")[3];
                            const [status_resp, template_resp] = await Promise.all([
                                $http.get(`/api/v1/generic_handler?action=get_test_report_certificate_download_status&rid=${report_id}`),
                                $http.get('/api/v1/generic_handler?action=get_certificate_template_index_for_tests')
                            ]);

                            const certificate_enabled = status_resp.data.status && Boolean(status_resp.data.result.data);
                            const template_index = template_resp.data.status ? template_resp.data.result.data : null;

                            if (certificate_enabled && template_index !== null) {
                                $scope.certificate_download_status = true;
                                $scope.renderCertificate(template_index);
                            }
                        } catch (error) {
                            console.error('Error initializing certificate:', error);
                            $scope.certificate_download_status = false;
                        }
                    }

                    initializeCertificate();
                })
            };

            $scope.downloadCertificate = function () {
                // Download the certificate as image
                const canvas = document.getElementById('certificate_canvas'),
                    link = document.createElement('a');
                link.download = 'certificate.png';
                link.href = canvas.toDataURL('image/png');
                link.click();
            };
            
            $scope.get_comparison_data = function(sec_name, index) {
                $scope.comparison_data = {
                    you: $scope.your_data[sec_name],
                    topper: $scope.topper_data[sec_name]
                };
                $scope.active_class = sec_name;
                if (sec_name != "Overall") {
                    $scope.swapArray(0, index);
                }
            };
            $scope.get_class_name = function(str) {
                if (str == "fastest_area") {
                    return "blue";
                } else if (str == "slowest_area") {
                    return "yellow";
                } else if (str == "weakness") {
                    return "red";
                } else if (str == "strengths") {
                    return "green";
                }
            };

            $scope.send_review_data = function(
                rid,
                difficulty_value,
                rating_value,
                comment_value
            ) {
                if (!checkReviewFormFields(rating_value, difficulty_value)) return;
                var req = {
                    method: "POST",
                    url: "/api/v1/mytests/submit_review_data",
                    data: {
                        report_id: rid,
                        difficulty: difficulty_value,
                        rating: rating_value,
                        comment: comment_value
                    },
                    headers: {
                        "Content-Type": "application/json"
                    }
                };
                $http(req).then(
                    function(response) {
                        $(".reportPageAlert").fadeIn(500);
                        if (response.data.status) {
                            $scope.postReview.status = true;
                            $scope.postReview.msg = "Success";
                            $("#reviewModal").modal("hide");
                            $timeout(function() {
                                $scope.reviewed = false;
                            }, 1500);
                        } else {
                            $scope.postReview.status = false;
                            $scope.postReview.msg = response.data.msg;
                        }
                        $timeout(function() {
                            $(".reportPageAlert").fadeOut(500);
                        }, 1500);
                    },
                    function(error) {
                        console.log("Something went wrong! Please try again later!");
                    }
                );
            };

            var checkReviewFormFields = function(rating_value, difficulty_value) {
                var response = true;
                if (!rating_value) {
                    $("#rating_required").fadeIn(200);
                    response = false;
                }
                if (!difficulty_value) {
                    $("#difficulty_required").fadeIn(200);
                    response = false;
                }
                $timeout(function() {
                    $("#rating_required").fadeOut(200);
                    $("#difficulty_required").fadeOut(200);
                }, 2000);
                return response;
            };
    
            $scope.get_details_analytics = function(sec_id, index_id) {
                $scope.ajaxLoading = true;
                let q_args = new URLSearchParams(window.location.search);
                let data = {};
                if (q_args.get('view')) {
                    data['view'] = q_args.get('view');
                }
                if (q_args.get('selected_language')) {
                    data['selected_language'] = q_args.get('selected_language');
                }
                let report_data_url = `/api/v1/mytests/submitdata?rid=${location.pathname.split("/")[3]}&sid=${sec_id}&${new URLSearchParams(data).toString()}`;
                let req = {
                    method: "GET",
                    url: report_data_url,
                    headers: {
                        "Content-Type": "application/json"
                    }
                };
                $http(req).then(
                    function(response) {
                        if (response.data.status) {
                            let data = response.data.result.data;
                            shuffle(data,location.pathname.split("/")[2]);
                            $scope.p_analytics_data[index_id].data = data.sec_questions;
                            $scope.p_analytics_data[index_id].passages = data.passages;
                            $scope.p_analytics_data[index_id].sol_passage = data.sol_passage;
                            $scope.show_data = $scope.p_analytics_data[index_id].data;
                            $scope.show_data_passages = $scope.p_analytics_data[index_id].passages;
                            $scope.show_data_sol_passage = $scope.p_analytics_data[index_id].sol_passage;
                            $scope.show_single_data = $scope.show_data[0];
                            
                            if ($rootScope.root_user_data.level < 9) {
                                $scope.p_analytics_data[index_id].qc_ids = data.qc_ids;
                                $scope.quality_checked_data = $scope.p_analytics_data[index_id].qc_ids;
                                $scope.p_analytics_data[index_id].qp_ids = data.qp_ids;
                                $scope.question_passed_data = $scope.p_analytics_data[index_id].qp_ids;
                                $scope.p_analytics_data[index_id].origin_data = data.dtc_question_origin_source_location_q_ids;
                                $scope.dtc_question_origin_source_location_q_ids = $scope.p_analytics_data[index_id].origin_data;
                                if($scope.dtc_question_origin_source_location_q_ids) {
                                    $scope.question_source_location = true;
                                }

                                let question_passed_value = false;
                                $scope.qc_username = null;
                                if($scope.question_passed_data[$scope.show_single_data[12]]) {
                                    if ($scope.question_passed_data[$scope.show_single_data[12]].hasOwnProperty($scope.show_single_data[13])) {
                                        if ($scope.question_passed_data[$scope.show_single_data[12]][$scope.show_single_data[13]].status) {
                                            question_passed_value = true;
                                            $scope.qc_username = $scope.question_passed_data[$scope.show_single_data[12]][$scope.show_single_data[13]].qp_user_name;
                                        }
                                        else if ($scope.question_passed_data[$scope.show_single_data[12]][$scope.show_single_data[13]].qp_review_user_name) {
                                            $scope.qc_username = $scope.question_passed_data[$scope.show_single_data[12]][$scope.show_single_data[13]].qp_review_user_name;
                                        }
                                    }
                                }
                                $scope.current_question_qp_checked = question_passed_value;

                                var quality_checked_value = false;
                                if($scope.quality_checked_data[$scope.show_single_data[12]]) {
                                    if ($scope.quality_checked_data[$scope.show_single_data[12]].hasOwnProperty($scope.show_single_data[13])) {
                                        if ($scope.quality_checked_data[$scope.show_single_data[12]][$scope.show_single_data[13]].status) {
                                            quality_checked_value = true;
                                        }
                                        $scope.qc_username = $scope.quality_checked_data[$scope.show_single_data[12]][$scope.show_single_data[13]].qc_user_name;
                                    }
                                }
                                $scope.current_question_qc_checked = quality_checked_value;
                                clearScreenshot();
                            }

                            setMathJaxWithTimeout();
                        }
                        $scope.ajaxLoading = false;
                        removeBaseLoader();
                        // $scope.initializeSelect2();
                    },
                    function(error) {
                        console.log("Something went wrong! Please try again later!");
                    }
                );
            };

            function b64ToBlob(image) {
                function base64ToBlob(base64, mime) {
                    mime = mime || '';
                    var sliceSize = 1024;
                    var byteChars = window.atob(base64);
                    var byteArrays = [];

                    for (var offset = 0, len = byteChars.length; offset < len; offset += sliceSize) {
                        var slice = byteChars.slice(offset, offset + sliceSize);
                        var byteNumbers = new Array(slice.length);
                        for (var i = 0; i < slice.length; i++) {
                            byteNumbers[i] = slice.charCodeAt(i);
                        }
                        var byteArray = new Uint8Array(byteNumbers);
                        byteArrays.push(byteArray);
                    }
                    return new Blob(byteArrays, {type: mime});
                }

                var base64ImageContent = image.replace(/^data:image\/(png|jpg);base64,/, "");
                var blob = base64ToBlob(base64ImageContent, 'image/png');
                return blob;
            }

            $scope.closeModal = function(modal_type) {
                if (modal_type == 'review') {
                    $('#overrightQCModal').modal('hide');
                    for (let i=0; i<$scope.reviewSCindex; i++) {
                        $scope.review_screenshots.delete(`review_screenshots_${i}`);
                    }
                    $scope.qc_review_comment = '';
                    $('#screenshots_container_review').html('');
                    $scope.reviewSCindex = 0;
                }
                else if (modal_type == 'fail') {
                    $('#QCFailModal').modal('hide');
                    for (let i=0; i<$scope.failSCindex; i++) {
                        $scope.review_screenshots.delete(`qc_screenshots_${i}`);
                    }
                    $scope.qc_fail_comment = '';
                    $('#screenshots_container_failed').html('');
                    $scope.failSCindex = 0;
                }
            }

            function clearScreenshot() {
                for (let i=0; i<$scope.reviewSCindex; i++) {
                    $scope.review_screenshots.delete(`review_screenshots_${i}`);
                }
                $scope.reviewSCindex = 0;
                for (let i=0; i<$scope.failSCindex; i++) {
                    $scope.review_screenshots.delete(`qc_screenshots_${i}`);
                }
                $scope.failSCindex = 0;
            }

            $scope.pasteImage = function(e) {
                var items = (e.clipboardData || e.originalEvent.clipboardData).items;
                let isFocusFQC = $('#failed_image_input').is(":focus");
                let isFocusRQC = $('#review_image_input').is(":focus");
                $scope.postReview.status = false;
                $scope.postReview.msg = "Can't add more than 5 screenshot!";
                if (isFocusFQC) {
                    let sc_count = 0;
                    for (let i=0; i<$scope.failSCindex; i++) {
                        if ($scope.qc_screenshots.get(`qc_screenshots_${i}`)) {
                            sc_count += 1;
                        }
                    }
                    if (sc_count > 4) {
                        $(".reportPageAlert").fadeIn(200);
                        $timeout(function() {
                            $(".reportPageAlert").fadeOut(200);
                        }, 1000);
                        return;
                    }
                }
                if (isFocusRQC) {
                    let sc_count = 0;
                    for (let i=0; i<$scope.reviewSCindex; i++) {
                        if ($scope.review_screenshots.get(`review_screenshots_${i}`)) {
                            sc_count += 1;
                        }
                    }
                    if (sc_count > 4) {
                        $(".reportPageAlert").fadeIn(200);
                        $timeout(function() {
                            $(".reportPageAlert").fadeOut(200);
                        }, 1000);
                        return;
                    }
                }
                for (index in items) {
                    var item = items[index];
                    if (item.kind === 'file') {
                        var blob = item.getAsFile();
                        var reader = new FileReader();
                        reader.onload = function(event){
                            let img_file = b64ToBlob(event.target.result);
                            let qc_sc = `
                                <div class="screenshot_cointainer">
                                    <img src="${event.target.result}" class="img-responsive" />`;
                            let focusID = '#screenshots_container_';
                            let sc_type = null;
                            let screenshot_count = 0;
                            if (isFocusFQC) {
                                focusID += 'failed';
                                $scope.qc_screenshots.append(`qc_screenshots_${$scope.failSCindex}`, img_file);
                                sc_type = 'fail';
                                $scope.failSCindex += 1;
                                screenshot_count = $scope.failSCindex;
                            }
                            else {
                                focusID += 'review';
                                $scope.review_screenshots.append(`review_screenshots_${$scope.reviewSCindex}`, img_file);
                                sc_type = 'review';
                                $scope.reviewSCindex += 1;
                                screenshot_count = $scope.reviewSCindex;
                            }
                            qc_sc += `
                                    <span data-img_type="${sc_type}" data-img_index="${screenshot_count-1}" class="screenshot_remove" ng-click="removeScreenshot($event)">x</span>
                                </div>`;
                            angular.element(focusID).append($compile(qc_sc)($scope));
                        };
                        reader.readAsDataURL(blob);
                    }
                }
            };

            $scope.removeScreenshot = function(el) {
                let sc_type = el.currentTarget.getAttribute("data-img_type");
                let sc_index = el.currentTarget.getAttribute("data-img_index");
                if (sc_type == 'fail') {
                    $scope.qc_screenshots.delete(`qc_screenshots_${sc_index}`);
                }
                else if (sc_type == 'review') {
                    $scope.review_screenshots.delete(`review_screenshots_${sc_index}`);
                }
                $(el.currentTarget).parent().remove();
            }

            $scope.submitQuestionPass = function() {
                $scope.qc_btn_disabled = true;
                let current_section = $scope.current_sec,
                    current_q_id = $scope.show_single_data[12],
                    current_sce_id = $scope.sec_id,
                    current_lang_code = $scope.show_single_data[13];
                let formData = new FormData();
                formData.append('test_id', $scope.report_data.test_details.tid)
                formData.append('sec_id', current_sce_id)
                formData.append('q_id', current_q_id)
                formData.append('lang_code', current_lang_code)
                let url = '/api/v1/testapp/testreport/question_quality_check?action=set_question_status&status_type=pass';

                $http({
                    url: url,
                    method: 'POST',
                    data: formData,
                    headers: { 'Content-Type': undefined},
                    transformRequest: angular.identity
                }).then(function(response) {
                    $(".reportPageAlert").fadeIn(200);
                    if(response.data.status) {
                        let returned_data = response.data.result.data;
                        if (!$scope.p_analytics_data[current_section].qp_ids.hasOwnProperty(current_q_id)) {
                            $scope.p_analytics_data[current_section].qp_ids[current_q_id] = {};
                            $scope.question_passed_data[current_q_id] = {};
                        }
                        $scope.p_analytics_data[current_section].qp_ids[current_q_id][current_lang_code] = returned_data;
                        $scope.question_passed_data[current_q_id][current_lang_code] = returned_data;
                        $scope.qc_username = returned_data.qp_user_name;
                        $scope.postReview.status = true;
                        $scope.postReview.msg = "Success";
                        $scope.current_question_qp_checked = true;
                    }
                    else {
                        $scope.current_question_qp_checked = false;
                        $scope.postReview.status = false;
                        $scope.postReview.msg = "Failed";
                    }
                    $timeout(function() {
                        $(".reportPageAlert").fadeOut(200);
                    }, 1000);
                    $scope.qc_btn_disabled = false;
                },
                function (error) {
                    $(".reportPageAlert").fadeIn(200);
                    $scope.current_question_qp_checked = false;
                    $scope.postReview.status = false;
                    $scope.postReview.msg = "Failed";
                    $timeout(function() {
                        $(".reportPageAlert").fadeOut(200);
                    }, 1000);
                    $scope.qc_btn_disabled = false;
                });
            };
            
            $scope.buildQuestionOriginUrl = function() {
                let current_q_id = $scope.show_single_data[12];
                if (!(current_q_id in $scope.dtc_question_origin_source_location_q_ids)) {
                    return;
                }
                let dtc_question_origin_source = JSON.parse($scope.dtc_question_origin_source_location_q_ids[current_q_id]);
                let url = `/admin/freshdesk_get_question_details?test_id=${dtc_question_origin_source['l5_id']}&sec_id=${dtc_question_origin_source['sec_id']}&qid=${dtc_question_origin_source['q_id']}`;
                window.open(url, '_blank');
            };

            $scope.openQCFailModal = function(confirm=false, qp_review_fail_comment=null) {
                if (!confirm) {
                    $('#QCFailModal').modal('show');
                    return;    
                }
                $scope.qc_btn_disabled = true;
                let current_section = $scope.current_sec,
                    current_q_id = $scope.show_single_data[12],
                    current_lang_code = $scope.show_single_data[13];
                let url = '/api/v1/testapp/testreport/question_quality_check?action=set_question_status&status_type=fail';
                let formData = new FormData();
                formData.append('qp_id',  $scope.question_passed_data[current_q_id][current_lang_code].id);
                formData.append('qp_review_fail_comment', qp_review_fail_comment);
                if ($scope.failSCindex > 0) {
                    for (let i=0; i<$scope.failSCindex; i++) {
                        let sc_name = `qc_screenshots_${i}`;
                        if ($scope.qc_screenshots.get(sc_name)) {
                            formData.append('qp_review_fail_screenshots', $scope.qc_screenshots.get(sc_name), `sc_${i}.png`);
                        }
                    }
                }
                $http({
                    url: url,
                    method: 'POST',
                    data: formData,
                    headers: { 'Content-Type': undefined},
                    //prevents serializing payload.  don't do it.
                    transformRequest: angular.identity
                }).then(function(response) {
                    $(".reportPageAlert").fadeIn(200);
                    if(response.data.status) {
                        if (!$scope.p_analytics_data[current_section].qp_ids.hasOwnProperty(current_q_id)) {
                            $scope.p_analytics_data[current_section].qp_ids[current_q_id] = {};
                            $scope.question_passed_data[current_q_id] = {};
                        }
                        let returned_data = {
                            id: response.data.result.data.id,
                            status: null,
                            qp_review_user_name: response.data.result.data.qp_review_user_name,
                            qp_review_fail_comment: qp_review_fail_comment,
                            qp_review_fail_screenshots: response.data.result.data.qp_review_fail_screenshots
                        }
                        $scope.p_analytics_data[current_section].qp_ids[current_q_id][current_lang_code] = returned_data;
                        $scope.question_passed_data[current_q_id][current_lang_code] = returned_data;
                        $scope.current_question_qp_checked = false;
                        $scope.qc_username = returned_data.qp_review_user_name;
                        $scope.postReview.status = true;
                        $scope.postReview.msg = "Success";
                        $scope.closeModal('fail');
                    }
                    else {
                        $scope.postReview.status = false;
                        $scope.postReview.msg = "Failed";
                    }
                    $timeout(function() {
                        $(".reportPageAlert").fadeOut(200);
                    }, 1000);
                    $scope.qc_btn_disabled = false;
                },
                function (error) {
                    $(".reportPageAlert").fadeIn(200);
                    $scope.postReview.status = false;
                    $scope.postReview.msg = "Failed";
                    $timeout(function() {
                        $(".reportPageAlert").fadeOut(200);
                    }, 1000);
                    $scope.qc_btn_disabled = false;
                });
            }

            $scope.overrightQualityChecked = function (confirm=false, qc_review_comment=null) {
                if (!confirm) {
                    $('#overrightQCModal').modal('show');
                    return;
                }
                $scope.qc_btn_disabled = true;
                let current_section = $scope.current_sec,
                    current_q_id = $scope.show_single_data[12],
                    current_lang_code = $scope.show_single_data[13];
                let url = '/api/v1/testapp/testreport/question_quality_check?action=set_qc_status&qc_type=fail';
                let formData = new FormData();
                formData.append('qc_id', $scope.quality_checked_data[current_q_id][current_lang_code].id);
                formData.append('qc_review_fail_comment', qc_review_comment);
                if ($scope.reviewSCindex > 0) {
                    for (let i=0; i<$scope.reviewSCindex; i++) {
                        let sc_name = `review_screenshots_${i}`;
                        if ($scope.review_screenshots.get(sc_name)) {
                            formData.append('qc_review_fail_screenshots', $scope.review_screenshots.get(sc_name), `sc_${i}.png`);
                        }
                    }
                }
                
                $http({
                    url: url,
                    method: 'POST',
                    data: formData,
                    headers: { 'Content-Type': undefined},
                    transformRequest: angular.identity
                }).then(function(response) {
                    $(".reportPageAlert").fadeIn(200);
                    if(response.data.status) {
                        let returned_data = response.data.result.data;
                        $scope.p_analytics_data[current_section].qc_ids[current_q_id][current_lang_code].status = null;
                        $scope.p_analytics_data[current_section].qc_ids[current_q_id][current_lang_code].qc_review_fail_comment = qc_review_comment;
                        $scope.p_analytics_data[current_section].qc_ids[current_q_id][current_lang_code].qc_review_fail_screenshots = returned_data.qc_review_fail_screenshots;
                        $scope.p_analytics_data[current_section].qc_ids[current_q_id][current_lang_code].qc_review_user_name = returned_data.qc_review_user_name;
                        $scope.p_analytics_data[current_section].qc_ids[current_q_id][current_lang_code].qc_history = null;

                        $scope.quality_checked_data[current_q_id][current_lang_code].status = null;
                        $scope.quality_checked_data[current_q_id][current_lang_code].qc_review_fail_comment = qc_review_comment;
                        $scope.quality_checked_data[current_q_id][current_lang_code].qc_review_fail_screenshots = returned_data.qc_review_fail_screenshots;
                        $scope.quality_checked_data[current_q_id][current_lang_code].qc_review_user_name = returned_data.qc_review_user_name;
                        $scope.quality_checked_data[current_q_id][current_lang_code].qc_history = null;

                        $scope.qc_username = returned_data.qc_review_user_name;

                        $scope.postReview.status = true;
                        $scope.postReview.msg = "Success";
                        $scope.current_question_qc_checked = false;
                        clearScreenshot();
                        $scope.closeModal('review');
                    }
                    else {
                        $scope.postReview.status = false;
                        $scope.postReview.msg = "Failed";
                    }
                    $timeout(function() {
                        $(".reportPageAlert").fadeOut(200);
                    }, 1000);
                    $scope.qc_btn_disabled = false;
                },
                function (error) {
                    $(".reportPageAlert").fadeIn(200);
                    $scope.postReview.status = false;
                    $scope.postReview.msg = "Failed";
                    $timeout(function() {
                        $(".reportPageAlert").fadeOut(200);
                    }, 1000);
                    $scope.qc_btn_disabled = false;
                });
            };

            $scope.proofReadingQC = function() {
                $scope.qc_btn_disabled = true;
                let current_section = $scope.current_sec,
                    current_q_id = $scope.show_single_data[12],
                    current_lang_code = $scope.show_single_data[13];

                let url = '/api/v1/testapp/testreport/question_quality_check?action=set_qc_review_status&review_status=pass';
                let formData = new FormData();
                formData.append('qc_id', $scope.quality_checked_data[current_q_id][current_lang_code].id);

                $http({
                    url: url,
                    method: 'POST',
                    data: formData,
                    headers: { 'Content-Type': undefined},
                    transformRequest: angular.identity
                }).then(function(response) {
                    $(".reportPageAlert").fadeIn(200);
                    if(response.data.status) {
                        let returned_data = response.data.result.data;
                        $scope.p_analytics_data[current_section].qc_ids[current_q_id][current_lang_code].qc_review_user_name = returned_data.qc_review_user_name;
                        $scope.quality_checked_data[current_q_id][current_lang_code].qc_review_user_name = returned_data.qc_review_user_name;
                        $scope.quality_checked_data[current_q_id][current_lang_code].qc_history = null;
                    }
                    else {
                        $scope.postReview.status = false;
                        $scope.postReview.msg = response.data.msg ? response.data.msg : "Failed";
                    }
                    $timeout(function() {
                        $(".reportPageAlert").fadeOut(200);
                    }, 1000);
                    $scope.qc_btn_disabled = false;
                },
                function (error) {
                    $(".reportPageAlert").fadeIn(200);
                    $scope.postReview.status = false;
                    $scope.postReview.msg = "Failed";
                    $timeout(function() {
                        $(".reportPageAlert").fadeOut(200);
                    }, 1000);
                    $scope.qc_btn_disabled = false;
                });
            }

            $scope.submitQualityChecked = function () {
                $scope.qc_btn_disabled = true;
                let current_section = $scope.current_sec,
                    current_q_id = $scope.show_single_data[12],
                    current_sce_id = $scope.sec_id,
                    current_lang_code = $scope.show_single_data[13];
                let url = '/api/v1/testapp/testreport/question_quality_check?action=set_qc_status&qc_type=pass';
                
                let formData = new FormData();
                formData.append('test_id', $scope.report_data.test_details.tid)
                formData.append('sec_id', current_sce_id)
                formData.append('q_id', current_q_id)
                formData.append('lang_code', current_lang_code)
                
                $http({
                    url: url,
                    method: 'POST',
                    data: formData,
                    headers: { 'Content-Type': undefined},
                    transformRequest: angular.identity
                }).then(function(response) {
                    $(".reportPageAlert").fadeIn(200);
                    if(response.data.status) {
                        if (!$scope.p_analytics_data[current_section].qc_ids.hasOwnProperty(current_q_id)) {
                            $scope.p_analytics_data[current_section].qc_ids[current_q_id] = {};
                            $scope.quality_checked_data[current_q_id] = {};
                        }
                        let returned_data = response.data.result.data;
                        $scope.p_analytics_data[current_section].qc_ids[current_q_id][current_lang_code] = returned_data;
                        $scope.quality_checked_data[current_q_id][current_lang_code] = returned_data;
                        $scope.current_question_qc_checked = true;
                        $scope.qc_username = returned_data.qc_user_name;
                        $scope.postReview.status = true;
                        $scope.postReview.msg = "Success";
                        clearScreenshot();
                    }
                    else {
                        $scope.current_question_qc_checked = false;
                        $scope.postReview.status = false;
                        $scope.postReview.msg = response.data.msg ? response.data.msg : "Failed";
                    }
                    $timeout(function() {
                        $(".reportPageAlert").fadeOut(200);
                    }, 1000);
                    $scope.qc_btn_disabled = false;
                },
                function (error) {
                    $(".reportPageAlert").fadeIn(200);
                    $scope.current_question_qc_checked = false;
                    $scope.postReview.status = false;
                    $scope.postReview.msg = "Failed";
                    $timeout(function() {
                        $(".reportPageAlert").fadeOut(200);
                    }, 1000);
                    $scope.qc_btn_disabled = false;
                });
            };

            $scope.showQuestionHistory = function(current_sec, q_id, lang_code) {
                let test_id = $scope.report_data.test_details.tid;
                $scope.qc_btn_disabled = true;
                let url = `/api/v1/testapp/testreport/question_quality_check?action=get_qp_qc_history&test_id=${test_id}&q_id=${q_id}&lang_code=${lang_code}`;
                $http.get(url).then(function(response) {
                    if (response.status) {
                        let data = response.data.result.data;
                        let restructured_data = [];
                        angular.forEach(data, function(value, index) {
                            if (value[5] == 'qp') {
                                if (!value[0] && value[3]) {
                                    restructured_data.push({
                                        status: 'QUE Failed',
                                        date: localDatetimeString(value[3]),
                                        user: value[4],
                                        color_class: 'text-danger',
                                        imageUrl: JSON.parse(value[10]),
                                        comment: value[11],
                                        styleInclude : 'cursor:pointer; text-decoration: underline;'
                                    });
                                }
                                if (value[0] || value[3]) {
                                    restructured_data.push({
                                        status: 'QUE Passed',
                                        date: localDatetimeString(value[1]),
                                        user: value[2],
                                        color_class: 'text-primary',
                                        styleInclude : ''
                                    });
                                }
                            }
                            else if ((value[5] == 'qc')) {
                                if (value[6]) {
                                    restructured_data.push({
                                        status: 'QC Review Failed',
                                        date: localDatetimeString(value[6]),
                                        user: value[7],
                                        color_class: 'text-secondary',
                                        styleInclude : ''
                                    });
                                }
                                if (!value[0] && value[3]) {
                                    restructured_data.push({
                                        status: 'QA Failed',
                                        date: localDatetimeString(value[3]),
                                        user: value[4],
                                        color_class: 'text-warning',
                                        imageUrl: JSON.parse(value[8]),
                                        comment: value[9],
                                        styleInclude : 'cursor:pointer; text-decoration: underline;'
                                    });
                                }
                                if (value[0] && value[3]) {
                                    restructured_data.push({
                                        status: 'QA Passed',
                                        date: localDatetimeString(value[3]),
                                        user: value[4],
                                        color_class: 'text-info',
                                        styleInclude : ''
                                    });
                                }
                                if (value[0] || value[3]) {
                                    restructured_data.push({
                                        status: 'QC Passed',
                                        date: localDatetimeString(value[1]),
                                        user: value[2],
                                        color_class: 'text-success',
                                        styleInclude : ''
                                    });
                                }
                            }
                        });
                        restructured_data = restructured_data.sort((a, b) =>new Date(b.date) - new Date(a.date));
                        $scope.p_analytics_data[current_sec].qc_ids[q_id][lang_code].qc_history = restructured_data;
                        $scope.quality_checked_data[q_id][lang_code].qc_history = restructured_data;
                    }
                    $scope.qc_btn_disabled = false;
                },
                function (error) {
                    console.log(error);
                    $scope.qc_btn_disabled = false;
                });
            }

            function localDatetimeString(date) {
                if (!date) return '-';
                // Generate a user friendly, readable & local time from a string version of standard timestamp
                var options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true };
                date = (date.split('.')[0].replace(/\-/g, ' ') + " UTC");
                return (new Date(date)).toLocaleDateString("en-US", options);
            }

            $scope.scJsonDcode = function(data) {
                return data ? JSON.parse(data) : []
            }

            $scope.get_sub_sec_details = function (parent_section_index) {
                $scope.show_current_parent_index = parent_section_index;
                let section_id_to_show = $scope.parent_index_to_sec_id_mapping[$scope.show_current_parent_index][0];
                $scope.report_data.scorecard.forEach(function (section_object, section_index) {
                    if (section_object[7] === section_id_to_show) {
                        $scope.get_sec_details(section_index);
                    }
                });
            }

            $scope.get_sec_details = function(index_id) {
                $scope.current_index = 0;
                $scope.current_sec = index_id;
                $scope.sec_id = $scope.report_data.scorecard[index_id][7];
                $scope.sec_name = $scope.report_data.scorecard[index_id][0];
                if ($scope.p_analytics_data[index_id].data.length > 0) {
                    $scope.show_data = $scope.p_analytics_data[index_id].data;
                    $scope.show_data_passages = $scope.p_analytics_data[index_id].passages;
                    $scope.show_data_sol_passage = $scope.p_analytics_data[index_id].sol_passage;
                    $scope.show_single_data = $scope.show_data[0];
                    if ($rootScope.root_user_data.level < 9) {
                        $scope.quality_checked_data = $scope.p_analytics_data[index_id].qc_ids;
                        $scope.question_passed_data = $scope.p_analytics_data[index_id].qp_ids;

                        var question_passed_value = false;
                        $scope.qc_username = null;
                        if($scope.question_passed_data[$scope.show_single_data[12]]) {
                            if ($scope.question_passed_data[$scope.show_single_data[12]].hasOwnProperty($scope.show_single_data[13])) {
                                if ($scope.question_passed_data[$scope.show_single_data[12]][$scope.show_single_data[13]].status) {
                                    question_passed_value = true;
                                    $scope.qc_username = $scope.question_passed_data[$scope.show_single_data[12]][$scope.show_single_data[13]].qp_user_name;
                                }
                                else if ($scope.question_passed_data[$scope.show_single_data[12]][$scope.show_single_data[13]].qp_review_user_name) {
                                    $scope.qc_username = $scope.question_passed_data[$scope.show_single_data[12]][$scope.show_single_data[13]].qp_review_user_name;
                                }
                            }
                        }
                        $scope.current_question_qp_checked = question_passed_value;

                        var quality_checked_value = false;
                        if($scope.quality_checked_data[$scope.show_single_data[12]]) {
                            if ($scope.quality_checked_data[$scope.show_single_data[12]].hasOwnProperty($scope.show_single_data[13])) {
                                if ($scope.quality_checked_data[$scope.show_single_data[12]][$scope.show_single_data[13]].status) {
                                    quality_checked_value = true;
                                }
                                $scope.qc_username = $scope.quality_checked_data[$scope.show_single_data[12]][$scope.show_single_data[13]].qc_user_name;
                            }
                        }
                        $scope.current_question_qc_checked = quality_checked_value;
                        clearScreenshot();
                    }
                    setMathJaxWithTimeout();
                } else {
                    $scope.get_details_analytics($scope.sec_id, index_id);
                }
            };
            $scope.next_jump = function(index) {
                $scope.show_single_data = $scope.show_data[index];
                $scope.current_index = index;
                
                var question_passed_value = false;
                $scope.qc_username = null;
                if($scope.question_passed_data[$scope.show_single_data[12]]) {
                    if ($scope.question_passed_data[$scope.show_single_data[12]].hasOwnProperty($scope.show_single_data[13])) {
                        if ($scope.question_passed_data[$scope.show_single_data[12]][$scope.show_single_data[13]].status) {
                            question_passed_value = true;
                            $scope.qc_username = $scope.question_passed_data[$scope.show_single_data[12]][$scope.show_single_data[13]].qp_user_name;
                        }
                        else if ($scope.question_passed_data[$scope.show_single_data[12]][$scope.show_single_data[13]].qp_review_user_name) {
                            $scope.qc_username = $scope.question_passed_data[$scope.show_single_data[12]][$scope.show_single_data[13]].qp_review_user_name;
                        }
                    }
                }
                $scope.current_question_qp_checked = question_passed_value;

                var quality_checked_value = false;
                if($scope.quality_checked_data[$scope.show_single_data[12]]) {
                    if ($scope.quality_checked_data[$scope.show_single_data[12]].hasOwnProperty($scope.show_single_data[13])) {
                        if ($scope.quality_checked_data[$scope.show_single_data[12]][$scope.show_single_data[13]].status) {
                            quality_checked_value = true;
                        }
                        $scope.qc_username = $scope.quality_checked_data[$scope.show_single_data[12]][$scope.show_single_data[13]].qc_user_name;
                    }
                }
                $scope.current_question_qc_checked = quality_checked_value;
                clearScreenshot();
                
                setMathJaxWithTimeout();
            };
            $scope.toogle_div = function(arg) {
                angular.element('html, body').animate({ scrollTop: 0 }, 'slow');
                if (arg == "close") {
                    $scope.show_one = false;
                    $scope.get_sec_details(0);
                    checkRightButton();
                } else {
                    $scope.show_one = true;
                }
            };
            $scope._toString = function(arg) {
                return String.fromCharCode(65 + arg);
            };
            $scope.swapArray = function(index1, index2) {
                if (index2 > 1) {
                    var temp = $scope.sec_home[index1];
                    $scope.sec_home[index1] = $scope.sec_home[index2];
                    $scope.sec_home[index2] = temp;
                }
            };
            $scope.check_right_wrong_ans_class = function(
                index,
                correct_ans_keys,
                user_inputs
            ) {
                if (correct_ans_keys.indexOf(index) > -1) {
                    return "ts_right_ans";
                } else if (user_inputs) {
                    if (user_inputs.indexOf(index.toString()) > -1) {
                        return "ts_wrong_ans";
                    } else {
                        return "";
                    }
                } else {
                    return "";
                }
            };
            $scope.convert_to_timer = function(secTime) {
                if (secTime) {
                    var hours = Math.floor(secTime / 3600);
                    var min_left = Math.floor(secTime - hours * 3600);
                    var min = Math.floor(min_left / 60);
                    var sec = Math.floor(min_left - min * 60);
                    return $scope.add_zero_front(min) + ":" + $scope.add_zero_front(sec);
                } else if (secTime == 0) {
                    return "00:01";
                }
            };
            $scope.add_zero_front = function(arg) {
                return arg < 10 ? "0" + arg : arg;
            };
            $scope.toggleFeedbackDiv = () => {
                [$scope.showReport, $scope.errorMSG, $scope.reportType, $scope.commentBox] = [!$scope.showReport, '', null, ''];
                $('#ReportQuesModal').modal($scope.showReport ? 'show' : 'hide');
                $scope.initializeSelect2();
                // $scope.reportOn = false;
            };
            function setMathJaxWithTimeout() {
                $timeout(function() {
                    MathJax.typesetPromise();
                }, 200);
            }
            /* Report Question */
            $scope.reportQuestion = function(q_index, reportType, commentBox) {
                var qid = $scope.show_single_data[12];
                $scope.onGoingReport = true;
                $scope.reportOn = false;
                $scope.reportStatus = false;
                let modifiedComment = `
                    <b>Brand Name:</b> ${$('#wl_client_name').text()}
                    <br />
                `;
                if (commentBox) {
                    modifiedComment += `
                    <b>Comment:</b> ${commentBox}
                    `;
                }
                var req = {
                    method: "POST",
                    url: "/api/v1/testapp/questionerrorreport",
                    data: {
                        qid: qid,
                        test_id: $scope.report_data.test_details.tid,
                        report_key: reportType,
                        comment: modifiedComment,
                        sec_id: $scope.sec_id,
                        sec_name: $scope.sec_name,
                        q_no: q_index + 1
                    },
                    headers: {
                        "Content-Type": "application/json"
                    }
                };
                $http(req).then(
                    function(response) {
                        $scope.onGoingReport = false;
                        $scope.reportOn = true;
                        if (response.data.status) {
                            $scope.reportStatus = true;
                            $timeout(function() {
                                $scope.toggleFeedbackDiv();
                                $scope.reportOn = false;
                            }, 500);
                        } else {
                            $scope.errorMSG = response.data.msg;
                            $timeout(function() {
                                $scope.toggleFeedbackDiv();
                                $scope.reportOn = false;
                            }, 1000);
                        }
                    },
                    function(error) {
                        console.log("Something went wrong! Please try again later!");
                    }
                );
            };
            $scope.failedDetialsShow = function(data){
                if(data.status === "QUE Failed" || data.status === "QA Failed"){
                    var modal = document.getElementById("failedModal");
                    modal.style.display = "block";

                    // When the user clicks anywhere outside of the modal, close it
                    window.onclick = function(event) {
                        if (event.target == modal) {
                            modal.style.display = "none";
                        }
                    }
                    $scope.failedData = data;
                }
            }

            $scope.initializeSelect2 = function() {
                jQuery(document).ready(function($) {
                    $(".Select_report").select2({
                        placeholder: "Type of Error",
                        dropdownParent: $("#ReportQuesModal")
                    });
                });
            };
            function setMathJax() {
                return new Promise(function(resolve, reject) {
                    MathJax.typesetPromise().then(() => resolve(1));
                });
            }

            // Get text data for different languages from json file to use on page
            function getVernacularTextContent(lang_code) {
                let json_file_path= `static/json/final_static_text_json/test_report_${lang_code}.json`;
                $http.get(json_file_path).then(function Success(response) {
                    $rootScope.vernacularStaticTextContent = response.data;
                    if ($('#wl_client_id').text() == "1") {
                        $http.get('/api/v2/live_stats?p=user_profile_stats').then(function(response) {
                            let total_exams = 1200,
                                total_tests = 40000;
                            if (response.data.status) {
                                total_exams = response.data.result.data.total_exams;
                                total_tests = response.data.result.data.total_tests;
                            }
                            $rootScope.vernacularStaticTextContent['footer_section'][0] = $rootScope.vernacularStaticTextContent['footer_section'][0].replace('#test_count#', parseInt(total_tests).toLocaleString('en-IN'));
                            $rootScope.vernacularStaticTextContent['footer_section'][1] = $rootScope.vernacularStaticTextContent['footer_section'][1].replace('#exam_count#', parseInt(total_exams).toLocaleString('en-IN'));
                        });
                    }
                },
                function Error(response) {
                    if (response.status == 404) {
                        getVernacularTextContent("1")
                    }
                });
            }

            // initialize language code
            function getLanguageCode() {
                var languageCode = $.cookie("lang") || getDefaultLang();
                if (!languageCode) {
                    languageCode = "1"
                }
                return languageCode
            }
            $scope.downloadReportPDF = function() {
                $scope.ongoingDownloadPDF = true;
                let report_id = location.pathname.split("/")[3]
                let url = "/api/v1/mytests/test_report_data_for_pdf?rid=" + report_id;
                $http.get(url).then(function(response) {
                    if (response.data.status) {
                        let pdfURL = response.data.result.data.report_file_path;
                        var link = document.createElement('a');
                        link.href = pdfURL;
                        link.download = `report_${report_id}.pdf`;
                        link.dispatchEvent(new MouseEvent('click'));
                    }
                },
                function(error) {
                    console.log(error);
                }).then(function(res) {
                    $scope.ongoingDownloadPDF = false;
                });
            }
            $('#ReportQuesModal').on('hide.bs.modal', () => {
                [$scope.showReport, $scope.reportType, $scope.commentBox, $scope.reportOn] = [false, '', '', false];
            });
        }

    ]);
})(angular);