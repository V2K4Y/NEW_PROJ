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
        "$q",
        function($scope, $http, $location, $timeout, $rootScope, $q) {
            $scope.full_screen_opened = false;
            $scope.ajaxLoading = true;
            $scope.reviewed = true;
            $scope.show_one = true;
            $scope.report_data = {};
            $scope.user = {};
            $scope.secdata = [];
            $scope.wasted_minutes = 0;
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
            $scope.ongoingDownloadPDF = false;
            $scope.postReview = {
                status: true,
                msg: null
            };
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

            // When "pextn" cookie is present, it implies page is opened in iOS app and we update UI accordingly
            function getCookie(key) {
                let keyValue = document.cookie.match('(^|;) ?' + key + '=([^;]*)(;|$)');
                return keyValue ? keyValue[2].replace(/"/g, '') : null;
            }
            $scope.cookie_for_iPhone = getCookie("pextn");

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
                if ($location.search().user) {
                    $scope.user_name = decodeURI($location.search().user) + "'s";
                }
                $scope.get_test_details(
                    "GET",
                    "/api/v1/testapp/testreport/" + location.pathname.split("/")[3]
                );
            };

            function generate_single_question_html(single_question, index, q_class, passage) {
                let html = `
                <div class="${q_class}">
                    <div class="mob_pf_Ts_ques_solution">
                        <div class="col-xl-12 col-lg-12 col-md-12 col-sm-12" style="padding:0;">
                            <div class="row timer_section">
                                <div class="col-xl-6 col-lg-6 col-md-6 col-sm-6 col-xs-6" style="padding:0;">
                                    <h3 class="mt-3">Question ${index + 1}:</h3>
                                </div>`;

                if (single_question[11]) {
                    html += `
                        <div class="col-xl-6 col-lg-6 col-md-6 col-sm-6 Ques_attemptTime">
                            <h4 class="TS_timerWatch">
                                <span>${$scope.convert_to_timer(single_question[11])}</span>
                            </h4>
                        </div>`;
                }
                html += `</div></div>`;

                if (single_question[8]) {
                    html += `
                        <div>
                            <iframe src="${'static/media/qdump/' + single_question[7] + '/' + single_question[8] }" width="100%">
                                <p>Your browser does not support iframes.</p>
                            </iframe>
                        </div>`;
                }

                if (single_question[14]) {
                    html += `
                        <div dir="${single_question[13] == 15 ? 'rtl' : 'ltr'}">
                            <p>${passage}</p>
                        </div>`;
                }

                html += `
                    <div dir="${single_question[13] == 15 ? 'rtl' : 'ltr'}">
                        <span class="question_class">${single_question[2]}</span>
                    </div>`;
                
                html += `<ul class="mob_pf_Ts_solution_list" dir="${single_question[13] == 15 ? 'rtl' : 'ltr'}">`;
                if (single_question[10] == 1 || single_question[10] == 3) {
                    single_question[3].forEach(function(ans, ans_index) {
                        let ans_class = '';
                        if (ans_index == single_question[4][0]) ans_class = 'mob_pf_ts_right_ans';
                        else if (single_question[1]==0 && single_question[5]) {
                            if (ans_index.toString()==single_question[5][0]) {
                                ans_class = 'mob_pf_ts_wrong_ans';
                            }
                        }
                        html += `
                        <li class="${ans_class}">
                            <span class="mob_pf_solution_nob">(${$scope._toString(ans_index)})</span>&nbsp;<span class="mob_pf_TsSolution_Ans">${ans}</span>`;
                        if (ans_index == single_question[4][0]) {
                            html += `<span class="mob_pf_solution_right_ans">Correct Answer</span>`;
                        }
                        else if (single_question[1]==0 && single_question[5][0]) {
                            if (ans_index.toString()==single_question[5][0]) {
                                html += `<span class="mob_pf_solution_wrong_ans">Wrong Answer</span>`;
                            }
                        }
                        if (single_question[5]) {
                            if (ans_index == single_question[5][0]) {
                                html += `<span class="your_ans_tag">Your Answer</span>`;
                            }
                        }
                        html += '</li>';
                    });
                } else if (single_question[10] == 2) {
                    single_question[3].forEach(function(ans, ans_index) {
                        html += `<li class="${$scope.check_right_wrong_ans_class(ans_index, single_question[4], single_question[5])}">`;
                        html += `<span class="mob_pf_solution_nob">(${$scope._toString(ans_index)})</span>&nbsp;<span class="mob_pf_TsSolution_Ans">${ans}</span>`;
                        if ($scope.check_right_wrong_ans_class(ans_index, single_question[4], single_question[5])=='mob_pf_ts_right_ans') {
                            html += `<span class="mob_pf_solution_right_ans">Correct Answer</span>`;
                        }
                        else if ($scope.check_right_wrong_ans_class(ans_index, single_question[4], single_question[5])=='mob_pf_ts_wrong_ans') {
                            html += `<span class="mob_pf_solution_wrong_ans">Wrong Answer</span>`;
                        }
                        if (single_question[5]) {
                            if (single_question[5].indexOf(ans_index.toString()) > -1) {
                                html += `</span><span class="your_ans_tag" ng-if=""><b>Your Answer</b></span>`;
                            }
                        }
                        html += `</li>`;
                    });
                    
                } else if (single_question[10] == 4) {
                    if (single_question[5]) {
                        let ans_class = '';
                        if (single_question[1] == 1) {
                            ans_class = 'mob_pf_ts_right_ans';
                        }
                        else if (single_question[1] == 0) {
                            ans_class = 'mob_pf_ts_wrong_ans';
                        }
                        html += `
                            <li class="${ans_class}">
                                <span>${single_question[5][0]}</span>
                        `;
                        if (single_question[1] == 1) {
                            html += `<span class="mob_pf_solution_right_ans">Correct Answer</span>`; 
                        }
                        else if (single_question[1] == 1) {
                            html += `<span class="mob_pf_solution_wrong_ans">Wrong Answer</span>`; 
                        }
                        html += `
                                <span class="your_ans_tag"><b>Your Answer</b></span>
                            </li>
                        `;
                    }
                    else if (single_question[1] == 0 || !single_question[1]) {
                        html += `<li class="ts_right_ans">`;
                        if (single_question[4][0] != single_question[4][1]) {
                            html += `<span>The answer is in between ${single_question[4][0]} and ${single_question[4][1]}</span>`;
                        }
                        else if (single_question[4][0] == single_question[4][1]) {
                            html += `<span>${single_question[4][0]}</span>`;
                        }
                        html += `<span class="mob_pf_solution_right_ans">Correct Answer</span>`;
                        if (single_question[4] == single_question[5]) {
                            html += `<span class="your_ans_tag"><b>Your Answer</b></span>`;
                        }
                        html += `</li>`;
                    }
                } else if (single_question[10] == 5) {
                    if (single_question[5]) {
                        let ans_class = '';
                        if (single_question[1] == 1) {
                            ans_class = 'mob_pf_ts_right_ans';
                        }
                        else if (single_question[1] == 0) {
                            ans_class = 'mob_pf_ts_wrong_ans';
                        }
                        html += `
                            <li class="${ans_class}">
                                <span>${single_question[5][0]}</span>
                        `;
                        if (single_question[1] == 1) {
                            html += `<span class="mob_pf_solution_right_ans">Correct Answer</span>`; 
                        }
                        else if (single_question[1] == 1) {
                            html += `<span class="mob_pf_solution_wrong_ans">Wrong Answer</span>`; 
                        }
                        html += `
                                <span class="your_ans_tag"><b>Your Answer</b></span>
                            </li>
                        `;
                    }
                    else if (single_question[1] == 0 || !single_question[1]) {
                        html += `
                            <li class="mob_pf_ts_right_ans">
                                <span>${single_question[4][0]}</span>
                                <span class="mob_pf_solution_right_ans">Correct Answer</span>
                        `;
                        if (single_question[4] == single_question[5]) {
                            html += `<span class="your_ans_tag"><b>Your Answer</b></span>`;
                        }
                        html += `</li>`;
                    }
                }
                html += `</ul>`;

                if (single_question[6]) {
                    html += `
                        <div class="mob_pf_Ts_ques_explanation" dir="${single_question[13] == 15 ? 'rtl' : 'ltr'}">
                            <h3>Explanation:</h3>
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
                $('.mob_pf_test_perform').hide();
                $('.mob_performance_page').css('padding-top', '10px');
                $('.test_data_full').show();
                $("html, body").animate({ scrollTop: 0 }, "slow");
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
                                shuffle(data,location.pathname.split("/")[2]);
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
                <div id="Physics">
                    <div class="full_screen_btn">
                        <div>
                            <button type="button" class="btn btn-xs" onclick="exitFullSecrren()">Exit Reading Mode</button>
                            ${(api_response_data['ft_allow_test_report_pdf']) ? '<button type="button" class="btn btn-info btn-xs" onclick="printTOpdf()">Download PDF</button>' : ''}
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
                    let sec_class = `full_screen_sec_${i}`;
                    let sec_html = `
                        <div class="mob_pf_ques_analysis_content ${sec_class}">
                            <div class="full_screen_sec">
                                <h3>${$scope.report_data.scorecard[i][0]}</h3>
                            </div>
                    `;
                    
                    for (let q_index=0; q_index<$scope.p_analytics_data[i].data.length; q_index++) {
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

                    $('#Physics').append(sec_html);
                    await setMathJax();
                    await domtoimage.toPng($(`.${sec_class}`)[0]).then(function (dataUrl) {
                        let img = new Image();
                        img.src = dataUrl;
                        $(`.${sec_class}`).html(img);
                    });                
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
                            $scope.ajaxLoading = false;

                            // Hiding iPhone loader after the page is loaded using post message
                            if($scope.cookie_for_iPhone !== null){
                                let msg_parent = {
                                    'if_action': 'test_report_page_loaded'
                                }
                                parent.postMessage(msg_parent, "*");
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

                        function getTimeAnalytics(scorecard) {
                            let sec_ids = [];
                            let sec_id_and_sec_name_mapping = {};
                            scorecard.forEach( (item) => {
                                sec_ids.push(item[7]);
                                sec_id_and_sec_name_mapping[item[7]] = item[0];
                            });
                            let req = {
                                method: "GET",
                                url: `/api/v1/mytests/submitdata?rid=${location.pathname.split("/")[3]}&action=get_time_analysis_for_report`,
                                headers: {
                                    "Content-Type": "application/json"
                                }
                            };
                            
                            return $http(req).then(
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
                                        prepareGraphData();
                                    }
                                },
                                function(error) {
                                    console.log("Something went wrong! Please try again later!");
                                }
                            );
                        };

                        //data - scorecard
                        let scorecard = response.data.result.data.scorecard;
                        getTimeAnalytics(scorecard);
                        function prepareGraphData(){
                                let dataArray = getFormattedTimeAnalysis($scope.secdata);
                                $scope.wasted_minutes = $scope.min_converter(dataArray[2].reduce((a, b) => a + b, 0));

                                // Calculations relating to whether or not to show the time in horizontal bar graph
                                let zipped_vals = dataArray[1].map((element, index) => [element, dataArray[2][index]]);
                                let max_sum = zipped_vals.reduce((max_sum, element) => {
                                    return Math.max(max_sum, element[0] + element[1])
                                }, 0);
                                let upper_limit_scale = Math.ceil(max_sum / 60);

                                // To clip the length of label so that time calculation fits on horizontal bar
                                let data_clip = [];
                                angular.forEach(dataArray[0], function (data) {
                                    if (data.length > 12) {
                                        data = data.slice(0, 12) + '...';
                                    }
                                    data_clip.push(data);
                                });
                                // Finding length of longest section name so that the text on bar will shift according to it
                                let max_length_section_name = data_clip.sort((a, b) => b.length - a.length)[0].length;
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
                                                    let scale_to_val_conversion_factor = 0.15;
                                                    if (parseFloat(dataset.data[index]) > upper_limit_scale * scale_to_val_conversion_factor) {
                                                        ctx.fillText(data, bar._model.x - 1, bar._model.y + 4);
                                                    }
                                                }), this)
                                            }), this);
                                        }
                                    },
                                    pointLabelFontFamily: "Quadon Extra Bold",
                                    scaleFontFamily: "Quadon Extra Bold",
                                };

                                let ctx = document.getElementById("marksChart");
                                let chart_options_object = {
                                    type: 'horizontalBar',
                                    data: {
                                        labels: data_clip,

                                        datasets: [{
                                            data: dataArray[2].map(x => (x / 60).toFixed(2)),
                                            label: 'Time wasted',
                                            backgroundColor: "#f19292",
                                            barPercentage: 1
                                        }, {
                                            data: dataArray[1].map(x => (x / 60).toFixed(2)),
                                            label: 'Time Utilised',
                                            backgroundColor: "#baf1a1",
                                            barPercentage: 1
                                        }]
                                    },
                                    options: barOptions_stacked
                                };
                                let myChart = new Chart(ctx, chart_options_object);
                                removeBaseLoader();
                        };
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
                                            ctx.fillStyle = '#444';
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
                    },
                    function(error) {
                        console.log("Something went wrong! Please try again later!");
                    }
                );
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
                var req = {
                    method: "GET",
                    url: "/api/v1/mytests/submitdata?rid=" +
                        location.pathname.split("/")[3] +
                        "&sid=" +
                        sec_id,

                    headers: {
                        "Content-Type": "application/json"
                    }
                };
                $http(req).then(
                    function(response) {
                        if (response.data.status) {
                            var data = response.data.result.data;
                            shuffle(data);
                            $scope.p_analytics_data[index_id].data = data.sec_questions;
                            $scope.p_analytics_data[index_id].passages = data.passages;
                            $scope.p_analytics_data[index_id].sol_passage = data.sol_passage;
                            $scope.show_data = $scope.p_analytics_data[index_id].data;
                            $scope.show_data_passages = $scope.p_analytics_data[index_id].passages;
                            $scope.show_data_sol_passage = $scope.p_analytics_data[index_id].sol_passage;
                            $scope.show_single_data = $scope.show_data[0];
                            setMathJaxWithTimeout();
                        }
                        $scope.ajaxLoading = false;
                        // $scope.initializeSelect2();
                    },
                    function(error) {
                        console.log("Something went wrong! Please try again later!");
                    }
                );
            };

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
                    setMathJaxWithTimeout();
                } else {
                    $scope.get_details_analytics($scope.sec_id, index_id);
                }
            };
            $scope.next_jump = function(index) {
                $scope.show_single_data = $scope.show_data[index];
                $scope.current_index = index;
                setMathJaxWithTimeout();
            };
            $scope.toogle_div = function(arg) {
                angular.element('html, body').animate({ scrollTop: 0 }, 'slow');
                if (arg == "close") {
                    $scope.show_one = false;
                    $scope.get_sec_details(0);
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
                    return "mob_pf_ts_right_ans";
                } else if (user_inputs) {
                    if (user_inputs.indexOf(index.toString()) > -1) {
                        return "mob_pf_ts_wrong_ans";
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