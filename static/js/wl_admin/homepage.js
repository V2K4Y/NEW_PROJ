const CONST_SEC = 1000;
const CONST_MIN = CONST_SEC*60;
const CONST_HOUR = CONST_MIN*60;
const CONST_DAY = CONST_HOUR*24;
const CONST_MONTH = CONST_DAY*30;

var PIE_CHART_CLICK_STATE_LABEL = {                             // Store recently clicked label of signup/payment distribution graph
    'signup_distribution': {},
    'payment_distribution': {},
    'free_tests_attempted_distribution': {}
};
var PIE_CHART_DATASETS = {                                      // Dataset to store API data for signup and payment pie-chart
    'signup_distribution': {},
    'payment_distribution': {},
    'free_tests_attempted_distribution': {},
    'current_days': 0
};
var CARD_ID_URL_MAP = {                                         // Map card_id to url where, on click event on graph, it will be redirected
    'payment_distribution': '/wl_admin/analytics/payment',
    'signup_distribution': '/wl_admin/analytics/signups',
    'free_tests_attempted_distribution': '/wl_admin/analytics/signups',
};
var QC_BAR_CHART_DATASET = {};
var MULTI_LINE_CHART_DS = {};                                   // Dataset to store API data for l2 exam analytics
var MULTI_LINE_CHART_INSTANCE = null;                           // Holds the chart.js refernce for bar chart

var MAX_BAR_CHART_PER_PAGE = 20;                                // Number of bar chart on single page of signup-payment bar-chart
var BAR_CHART_DATASETS = [];                                    // Dataset to store API data for signup-payment bar-chart
var BAR_CHART_INSTANCE = null;                                  // Holds the chart.js refernce for bar chart

var UNKNOWN_DEVICE = 'unknown_device';
var UNKNOWN_ANDROID = 'unknown_android';

$('body').on('website_feature_loaded', function() {
    init();
});

function init() {
    var default_days = 7;
    updateNoActivityHTML();                                     // Update the no data HTML case
    updateDaysDropdown();                                       // Update the select dropdown values
    $(".time_interval").val(`${default_days}`);                 // Choose defalut value on all
    updateHomepageElements(default_days);                       // draw pie chart for various distribution
    sessionStorageDataCheckAndRestore();                        // store and restore session (Outdated concept. has to be removed with timestamp in URL)
    let allowed_client_homepage_message = ["testseries.edugorilla.com", "exams.sdcampus.com", "chemtut.info", "amaracademy.co.in", "studententrance.com", "edu.incredibleielts.co.in", "www.klearedu.com", "www.theelegancestore.co.in", "mocktest.karangalinstitution.in", "www.courtgenic.com", "neetabhivrudhi.com", "skillunicorn.com", "www.thecuelearn.com", "exams.qprep.in", "guidezoneacademy.info", "intellectclasses.in", "cmcdps.com", "www.edpathshala.in", "1729classes.com", "www.flyair.in.net", "www.aviabacusandvedicmathsinstitute.com", "thestarstudy.com", "mocktests.sspsindia.in", "powerwings.co.in", "priyaseducationhouse.com", "idealacademyknw.in", "apexeducation.xyz", "www.jharkhandwala.in", "www.cdlb.co.in", "shikshagrow.com", "tdsinstitute.com", "kivimedichem.in", "ajstudentforum.co.in", "www.primeacademy.app", "prep.koutilya.guru", "www.everest360classes.com", "vedimo.in", "edubirds.in", "rdionline.in", "slotansolution.com", "upwalesir.online", "wavestutorials.com", "draftncraft.in", "saraswaticlasses.in", "tuitionadda.com", "prep.myneighbourhoodtutor.com", "edu.classuplive.com", "twinsisstudy.in", "fusiongrowth.org.in", "exams.classam.com", "wonderfulmindsinstitute.com", "raghaveducon.com", "studystore.in", "primelearninginstitute.com", "rugvedha.in", "learnsuccess.in", "moohdrah.com", "theskysays.com", "learnatcharteredtransizen.com", "app.examgram.in", "maxnxt.in", "iitneetchemistry.online", "test-series.iastarget.com", "nihalacademy.info", "mocktest.meritline.co.in", "eklavyaacademy.co.in", "thesuccssed.com", "aiiesinstitute.site", "test.theonlinehub.co.in", "aacharyaacademy.in", "examprep.collinsedtech.com", "pivinituhh.com", "testportal.careeraim.net", "testseries.nedc.org.in", "newgyangangaschool.in", "educrux.in", "test.studypillar.com", "onlineadhyayan.com", "myexams.co.in", "teacherscorner.in", "edugravity.in", "adarshclasses.com", "ziraedtech.com", "studies-today.com", "examzeal.com", "eduoxford.in", "on.onlinekalvi.in", "exam.idreamgroup.org", "shclasses.in", "smarttutoring.in", "estudy.trackqc.com", "studypointlakhimpur.com", "testvista.in", "studypoint.makingspark.in", "nmeptraining.narayanamepblr.com", "rishikulgroupofinstitutions.org", "dishahub.com", "prachiclasses.co.in", "auinstitute.co.in", "examcheck.in", "tirupaticoaching.com", "kccstudypoint.com", "youngkalam.in", "granthedu.com", "cwtestzone.com", "nimbs.co.in", "educatorachiever.co.in", "crackr.in", "acadole.com", "learningadda.info", "satguruclassesmalout.com", "sisyaa.in", "eduskilldigital.com", "purvataiyaari.com", "examtopers.com", "supertestprep.in", "prep-classes.in", "mitramguru.in", "noet.education", "justlegaltalk.in", "testseries.agradestudy.com", "wisdomstudyadda.com", "examezee.com", "abbalearning.com", "edutrivia.co.in", "careerdemy.co.in", "smilehealthcoach.com", "onlymathematics.info", "gyanmate.com", "zoadic.com", "niceeducationalconsultant.com", "lillykidsprioritizelearningcourses.in", "edumantraacademy.com", "mariseacademy.com", "mypk.in", "manojcpa.com", "edu-astrocourses.com", "selfstudy.sigmacomputer.in", "standardinstitutions.in", "mindfeedacademy.in", "eiffeleducation.in", "sikshamitra.com", "oxfordonlineacademy.com", "apexindiaacademy.com", "photonphysics.co.in", "drishtyhealthcare.com", "nunnatech.co.in", "prep.testclaps.com", "toppers-test.com", "ambitionclass.com", "bamboonews.info", "2ieducare.2nd-inning.in", "impulseratia.in", "learnifyeduversity.com", "susmitasclasses.com", "wefaseprep.com", "teachsprint.com", "gcsalwar.online", "edusmartcareerinstitute.in", "theexampaper.com", "eduvan.in", "starmounteducation.com", "notespur.com", "nirmalashikshasevasamiti.info", "mocktest.aspirewithpriya.com", "acemycet.in", "learneasy21.in", "a2zexam.com", "apnicoachingclasses.com", "selsams.com", "rakshaedumitra.in", "jasueducare.com", "fastmaths.in", "edustunt.online", "connect2mindz.com", "tests.thecareerguruonline.com", "mayacareeracademy.com", "sciencefusion.in", "www.vidyatarang.com", "www.hkdigitalacademy.com", "www.examprepare.in", "www.blisscorporates.in", "www.tgeclasses.in", "www.ananyas.in", "learn.aptitudemantra.in", "www.prodigytech.in", "www.bheemcgpscacademy.in", "www.praisenblessedwithcakes.co.in", "primepatheducation.in", "vscommerce.in", "drsdawale.in", "academy.easyreach.in", "learn.skillsgenix.com", "axonacc.com", "mycareersetu.com", "kianclasses.in", "edu.bio90.in", "academy.sugamvidyalaya.com", "makemebrainy.com", "edu.skillrab.ae", "florawell.in", "univedu.in", "shikshasaarthi.co.in", "scienceandtechacademy.live", "edu.fairstreet.in", "darsgahislamischool.com", "tuitionhubpatna.in", "orbinovaacademy.com", "goldleafeducation.in", "learn.adheyan.com", "testproprimeacademy.in", "kineticsclasses.com", "eekalavya.com", "bundelkhandacademyniwari.com", "rawatias.com", "vyomclasses.in", "risingnagaur.in", "boutiquetrainingcentre.com", "sweps.happylifeeducation.in", "edutechminds.in", "tests.academiagroup.in", "fshlearn.com", "bankersacademy.in", "study.csmc.training", "practicemocks.com", "testseries.pinnacleinstituteofbengal.in", "literatureworld.online", "learn.prabhacomputers.in", "class.aryamavastu.com", "eleganttutorials.com", "successacademyedu.in", "inspirationeducation.in", "satrang.in", "visvaacademy.in", "mytestpad.com", "muruganedutechacademypvtltd.com", "smartonlinecoachingcenter.com", "pranaymohtaclasses.in", "vishwasgpi.in.net", "jjecedu.in", "abhimaanias.com", "test.srikrishna.ac.in", "divinetutorial.in", "mocktest.hmthunt.com", "edu.shreeclassesjodhpur.in", "mocktest.study44.com", "neeoindia.in", "vsmart.co.in", "bahulaacademy.com", "thevidyaguru.online", "sakshamacademy.in", "scholacademy.in", "pathshala1979.co.in", "excellencecoachingclasses.in", "igniteacademy.live", "provinceeducare.in.net", "physicscoach.co.in", "testseries.jeetsacademy.com", "edulearning.co.in", "realonlinetest.in", "experienceinstitute.online", "vicetec.online", "careerclasses.online", "www.examwarriors.co.in", "edu.laraibobrain.com", "uniquesolutioncoachingclasses.com", "learn.fastestgrowingeducation.com", "testseries.missioninstituteprayagraj.com", "edu.aaasthi.com", "infinityiq.in", "fusionodisha.in", "learn.oodlesin.com", "testseries.aspireexams.com", "learningaksh.com", "aaliaclasses.com", "aptitudetestprep.com", "examonline24.co.in", "dilipeducation.online", "indianexams.org", "edvines.com", "wwrmpap.com", "www.mkitbg.com", "rmpschool.online", "zcubianspro.in", "sanjaytrusteducationcenter.in.net", "vidyapro.com", "drkanthiclasses.com", "mockgpt.in", "toppersminds.com", "skclass.in", "www.zeelacademy.com", "parikshatayari.com", "risingstarsainiknavodayacoaching.com", "testseries.ramachandraacademy.com", "prep.study2win.com", "educationforum.live", "study.globaledutech.in", "ishavasyam.online", "abhyaspariksha.com", "testseries.jrstudycentre.com", "everedu.in", "atctyping.com", "www.virtueias.co.in", "eurekaclasses.co.in", "nepsc.in", "exams.medblog18.in", "www.triumphcivilservicesacademy.com", "studentsorbit.com", "quantsyug.in", "2campus.in", "www.maharshieducation.in", "mobileschool.in", "bsvidyaniketan.com", "virajcoachingcenter.in.net", "myprepxl.com", "www.educonnect.co.in", "physicsverse.in", "study.shikshaclasses.com", "www.niseclasses.com", "study.thinknthriveacademy.in", "www.g9skills.in", "msinghtestseries.com", "bethegurus.com", "arunodayaclasses.in", "aimsclasses.in.net", "tejedu.com", "competitiveguide.co.in", "firstfoundationsinstitute.online", "practicepluses.com", "vortexacademy.in", "mastery.asloob.in", "aicexam.in", "parmartutorial.in", "vedant.net.in", "www.logigateseducation.com", "edu.successrider.com", "vermacoaching.in", "lccinfotech.online", "outboxlearning.in", "ranjanacademy.in"]
    if (allowed_client_homepage_message.includes(window.location.host)) {
        $('#homepage_message').show();
    }
}

function updateHomepageElements(days) {
    let currency_symbol = '₹';
    let payment_graph_type = $('select[name="payment_graph_type"]').val();
    // Update all the homepage elemts at ones
    let features_cookie_value = JSON.parse(getCookie("website_features_status"));
    if (features_cookie_value && 'currency_symbol' in features_cookie_value) {
        currency_symbol  = features_cookie_value['currency_symbol'];
    }
    let courses_cookie_value = (({ft_allow_e_library, ft_allow_live_classes, ft_allow_video_course}) => ({ft_allow_e_library, ft_allow_live_classes, ft_allow_video_course}))(features_cookie_value );
    let url = `/wl_admin?action=all&days=${days}&payment_graph_type=${payment_graph_type}&allowed_courses=${JSON.stringify(courses_cookie_value)}`;
    $.get(url, function (resp) {
        // Update card stats 
        let resp_data = resp.result.data;
        // Prepare dataset for bar-chart, line-chart & pie-charts
        QC_BAR_CHART_DATASET = resp_data['user_passed_qc'];
        updateGlobalBarChartDataset(resp_data);
        updateGlobalPieChartDataset(resp_data, days);
        if (resp_data['user_test_attempted']) {
            updateGlobalLineChartDataset(resp_data['user_test_attempted']);
        }
        // Update all homepage elements
        drawSignupPaymentQCBarChart();                                                      // Bar-chart
        drawExamAnalyticsLineGraph('user_test_attempted');                                // Multi-line-chart
        directDrawPieChart('exam_distribution');                                          // Pie-Chart
        directDrawPieChart('signup_distribution');                                        // Pie-Chart
        directDrawPieChart('payment_distribution');                                       // Pie-Chart
        directDrawPieChart('free_tests_attempted_distribution');                          // Pie-Chart
        consumedCouponProgressBarData();                                                  // Progress Bar
        $('#user_count').html(resp_data.user_count.toLocaleString("en-IN"));              // Single-card
        $('#user_count').parents('.card').fadeTo(400, 1);                                 // Show user_count card
        $('#total_earnings').html(`${currency_symbol} ${resp_data.total_earnings.toLocaleString("en-IN")}`);      // Single-card
        $('#total_earnings').parents('.card').fadeTo(400, 1);                                                     // Show total_earnings card
        if (resp_data.exam_count > 0) {
            $('#exam_count').html(resp_data.exam_count.toLocaleString("en-IN"));          // Single-card
            $('#exam_count').parents('.card').fadeTo(400, 1);                             // Show Exam count card
        }
        if (features_cookie_value['ft_allow_video_course'] && resp_data.video_courses_count > 0) {
            $('#video_courses').find('.text-value').html(resp_data.video_courses_count.toLocaleString("en-IN"));                 // Single-card
            $('#video_courses').fadeTo(400,1);                                                                                   // Show video_courses card
        } else {
            $('#video_courses').remove();
        }
        if (features_cookie_value['ft_allow_live_classes'] && resp_data.live_class_courses_count > 0) {
            $('#live_class_courses').find('.text-value').html(resp_data.live_class_courses_count.toLocaleString("en-IN"));       // Single-card
            $('#live_class_courses').fadeTo(400,1);                                                                              // Show live_class_courses card
        } else {
            $('#live_class_courses').remove();
        }
        if (features_cookie_value['ft_allow_e_library'] && resp_data.ebook_courses_count > 0) {
            $('#e_library').find('.text-value').html(resp_data.ebook_courses_count.toLocaleString("en-IN"));                     // Single-card
            $('#e_library').fadeTo(400,1);                                                                                       // Show e_library card
        } else {
            $('#e_library').remove();
        }
        if (WHITELABEL_PRIVILEDGE_CLIENT && resp_data.total_books_count > 0) {
            $('#total_books').find('.text-value').html(resp_data.total_books_count.toLocaleString("en-IN"));                     // Single-card
            $('#total_books').fadeTo(400,1);                                                                                     // Show total_books card
        } else {
            $('#total_books').remove();                                                                                          // Remove total_books card
        }
        if (WHITELABEL_PRIVILEDGE_CLIENT && resp_data.total_pi_count > 0) {
            $('#total_pi').find('.text-value').html(resp_data.total_pi_count.toLocaleString("en-IN"));                           // Single-card
            $('#total_pi').fadeTo(400,1);                                                                                        // Show total_pi card
        } else {
            $('#total_pi').remove();                                                                                             // Remove total_pi card
        }
        if (resp_data.sub_admin_count && resp_data.sub_admin_count > 0) {
            $('#sub_admin_count .text-value').html(`${resp_data.remaining_sub_admin_count > 0 ? resp_data.remaining_sub_admin_count : 0} / ${resp_data.sub_admin_count}`);     // Single-card
            $('#sub_admin_count').fadeTo(400,1);                                                                                 // Show sub admin count card
        } else {
            $('#sub_admin_count').remove();                                                                                      // Remove sub admin count card
        }
        if (resp_data.ft_allow_affiliated_dashboard && resp_data.ft_allow_affiliated_dashboard > 0) {
            $('#affiliated_dashboard_count .text-value').html(`${resp_data.remaining_allotment > 0 ? resp_data.remaining_allotment : 0} / ${resp_data.ft_allow_affiliated_dashboard}`);     // Single-card
            $('#affiliated_dashboard_count').fadeTo(400,1);                                                                                 // Show affiliated dashboard count card
        } else {
            $('#affiliated_dashboard_count').remove();                                                                                      // Remove affiliated dashboard count card
        }
    });
}

//############################################## L2 USER TEST ATTEMPTED LINE CHART #################################################

function updateGlobalLineChartDataset(api_response) {
    function pushDataInMultiLineDataset(index, data, label, total_value) {
        if(!data.length) return;
        MULTI_LINE_CHART_DS['data'][index].push({
            label: getNiceName(label),
            data: data,
            fill: false,
            borderWidth: 2,
            pointRadius: 2,
            pointHoverRadius: 2,
            total_value: total_value,
        });
    }

    function createDatasetOfUniqueLabels(dataset) {
        // Dataset may contain L2 exams of same name but they belongs to different L1 exam. That's why it gets necessary to make
        // each L2 exam name unique by appending L1 exam name next to it enclosed in brackets, for e.g., L2_exam (L1_exam)
        var label_cnt_ds = {};
        $.each(dataset, function(_, node) {
            if(!(node[1] in label_cnt_ds)) {
                label_cnt_ds[node[1]] = [];
            }
            if($.inArray(node[0], label_cnt_ds[node[1]]) == -1) {
                // Know how many L1 exam are there for the same L2 exam name
                label_cnt_ds[node[1]].push(node[0]);
            }
        });
        // Create a dataset for unique label of structure, similar to [ [new_unique_label, date, count] ]
        var unique_label_dataset = [];
        $.each(dataset, function(_, node) {
            var new_label = node[1];
            if(label_cnt_ds[node[1]].length > 1) {
                // If there is more than one L1 exam for a specific L2 exam then add L1 exam name next to L2 exam name
                new_label += ` (${node[0]})`;
            }
            unique_label_dataset.push([new_label, node[2], node[3]]);
        });
        return unique_label_dataset;
    }

    // process data of api_response to replace duplicate L2 exam by unique name
    api_response['data']['data'] = createDatasetOfUniqueLabels(api_response['data']['data']);
    var unit = api_response['data']['date_unit'];
    let date_format = getDateFormatFromDateUnit(unit);
    var dataset_clubbed_by_exam = {}, total_dataset = {}, total_count = 0;
    $.each(api_response['data']['data'], function(_, node) {
        if(!(node[0] in dataset_clubbed_by_exam)) {
            dataset_clubbed_by_exam[node[0]] = [];
        }
        if(!(node[1] in total_dataset)) {
            total_dataset[node[1]] = 0;
        }
        dataset_clubbed_by_exam[node[0]].push([node[1], node[2]]);
        total_dataset[node[1]] += node[2];
        total_count += node[2];
    });
    /* Generate multi line chartjs data-structure */
    MULTI_LINE_CHART_DS = {
        'data': {
            0: [],                   // Store separate dataset for each app
            1: [],                   // Store dataset for "total_test_attempted" line series
        },
        'unit': unit,
        'date_format': date_format,
        'total_count': total_count,
    };
    $.each(dataset_clubbed_by_exam, function(exam_name, node) {
        var total_value = 0, data = [];
        $.each(node, function (_, value) {
            data.push({ x: value[0], y: value[1] });
            total_value += value[1];
        });
        // Push to multi-line chartjs DS
        pushDataInMultiLineDataset(0, data, exam_name, total_value);
    });

    var data = [];
    $.each(total_dataset, function(date, value) {
        data.push({ x: date, y: value });
    });
    pushDataInMultiLineDataset(1, data, 'Total Test Attempted', total_count);
    // Update last_update_date
    updateLastUpdateDate('user_test_attempted', api_response['last_update_date'])

    // sort line series by total signup value. It will help to draw legends with some sense of ordering
    MULTI_LINE_CHART_DS['data'][0].sort(function(a, b) {
        return b.total_value - a.total_value;
    });
}

function drawExamAnalyticsLineGraph(card_id, show_trend_graph = false) {
    // Showing graph initially makes the graph animation visible
    $(`#${card_id}`).fadeTo(500, 1);
    // Get dataset index for which the line chart should be drawn.
    var dataset_index = show_trend_graph ? 0: 1;

    if(MULTI_LINE_CHART_INSTANCE != null) {
        MULTI_LINE_CHART_INSTANCE.destroy();
    }

    if(!MULTI_LINE_CHART_DS['data'] || (MULTI_LINE_CHART_DS['data'] && !MULTI_LINE_CHART_DS['data'][dataset_index].length)) {
        $(`#${card_id} .canvasAreaWrapper`).hide();
        $(`#${card_id} .chart-legend`).hide();
        $(`#${card_id} .no_data`).fadeIn(500);
        return;
    }

    $(`#${card_id} .canvasAreaWrapper`).fadeIn(500);     // Show Canvas
    $(`#${card_id} .no_data`).hide();                    // Hide no-data message
    $(`#${card_id} .chart-legend`).css('height', "");    // Reset Height of legend div
    $(`#${card_id} .chart-legend`).fadeIn(500)           // Show legend div

    MULTI_LINE_CHART_INSTANCE = new Chart($(`#${card_id} canvas`), {
        responsive: true,
        type: 'line',
        data: {
            datasets: MULTI_LINE_CHART_DS['data'][dataset_index],
        },
        options: {
            scales: {
                xAxes: [{
                    type: 'time',
                    distribution: 'series',
                    time: {
                        tooltipFormat: MULTI_LINE_CHART_DS['date_format'],
                        unit: MULTI_LINE_CHART_DS['unit'],
                    },
                    ticks: {
                        autoSkip: true,
                        autoSkipPadding: 90,
                        maxRotation: 0           // We don't trust chart.js for this
                    }
                }],
            },
            tooltips: {
                // If true, the tooltip mode applies only when the mouse position intersects with an element. If false, the mode will be applied at all times.
                intersect: false,
            },
            legend: {
                display: false,
            },
            legendCallback: function(chart) {
                var text = [];
                if(chart.legend.legendItems.length > 15) {
                    $(`#${card_id} .chart-legend`).css('height', "85px");
                }
                $(chart.legend.legendItems).each(function(index, legend) {
                    text.push(`<div class="legend-${index}" style="padding:0 5px;display:inline-block;" onclick="toggleLineShow(${index})">`);
                    text.push('<span style="background-color:' + legend.strokeStyle + ';"></span>');
                    text.push(legend.text);
                    text.push("</div> ");
                });
                return text.join("");
            },
            hover: {
                animationDuration: 0,           // duration of animations when hovering an item
            },
            animation: {
                duration: 0,                    // general animation time
            },
            plugins: {
                colorschemes: {
                  scheme: 'tableau.Classic10',
                }
            },
            maintainAspectRatio: false,         // We set the height & width explicitly to achieve a consistent, non-cluttered look. So no need for this parameter.
        }
    });
    $(`#${card_id} .chart-legend`).html(MULTI_LINE_CHART_INSTANCE.generateLegend());    // Update legend
}

function toggleLineShow(dataset_index) {
    var meta = MULTI_LINE_CHART_INSTANCE.getDatasetMeta(dataset_index);
    meta.hidden = meta.hidden === null? !MULTI_LINE_CHART_INSTANCE.data.datasets[dataset_index].hidden : null;
    MULTI_LINE_CHART_INSTANCE.update();
    $(`.legend-${dataset_index}`).toggleClass('strike-through-text');
}

function toggleTotalLineSeries(el, value) {
    // function to toggle between exam trend graph and total graph
    var card_id = $(el).parents('.card')[0].id;
    drawExamAnalyticsLineGraph(card_id, value);
}

//######################################################################################################################################

//################################################### PAYMENT VS SIGNUP AND QC PERCENTAGE BAR CHART $#####################################################
// Prepare dataset for QC bar chart
function roundDecimals(x) { return Number(Math.round(x+'e2')+'e-2'); }    // Function to round decimal values
function createQcDatasetWithLabel(dataset) {
    let l2_qc_ds = {}
    $.each(dataset, function(_, node) {
        if (node[1] == null) return;
        if (!(node[1] in l2_qc_ds)) {
            l2_qc_ds[node[1]] = new Set();
        }
        l2_qc_ds[node[1]].add(node[0]);
    });

    let final_dataset = [];
    $.each(dataset, function(_, node) {
        let unique_label = node[1];
        if (l2_qc_ds[node[1]].size > 1) {
            unique_label += ` (${node[0]})`;
        }
        final_dataset.push([unique_label, roundDecimals((node[2]/node[3]) * 100)])
    });
    return final_dataset;
}


function updateGlobalBarChartDataset(api_response) {
    function deviceNameInterpret(device_name, package_name) {
        if(device_name == UNKNOWN_DEVICE) {
            return null;
        }
        var device = device_name;
        if(package_name != null) {
            device = (package_name == '-') ? UNKNOWN_ANDROID: package_name;
        }
        return device;
    }

    function packageNameInterpret(package_name) {
        if(package_name == null) {
            return null;
        }
        return package_name == '-'? UNKNOWN_ANDROID: package_name;
    }

    function aggregateDataByDeviceName(dataset) {
        function createDatasetOfUniqueLabels(dataset) {
            // Dataset may contain L2 exams of same name (if there is any L3 app). That's why it gets necessary to make each L2 exam name unique by appending package_name next to it enclosed in
            // brackets, for e.g., L2_exam (package_name). Also if L2_name does not exist (for main app) then we will show only package_name
            var label_cnt_ds = {};
            $.each(dataset, function(_, node) {
                if(node[2] == null) {
                    return;
                }
                if(!(node[2] in label_cnt_ds)) {
                    label_cnt_ds[node[2]] = new Set();
                }
                label_cnt_ds[node[2]].add(node[1]);
            });
            // Create a dataset for unique label of structure, similar to [ [xda_device, new_unique_label, count] ]
            var unique_label_dataset = [];
            $.each(dataset, function(_, node) {
                // Get last name from the package
                node[1] = packageNameInterpret(node[1]);
                if(node[2] == null) {
                    unique_label_dataset.push([node[0], node[1], node[3]]);
                    return;
                }
                var new_label = node[2];
                if(label_cnt_ds[node[2]].size > 1) {
                    // If there is more than one L1 exam for a specific L2 exam then add L1 exam name next to L2 exam name
                    new_label += ` (${node[1]})`;
                }
                unique_label_dataset.push([node[0], new_label, node[3]]);
            });
            return unique_label_dataset;
        }

        var device_array_index = {};                                                // Dictionary to hold the index of device in BAR_CHART_DATASETS
        let signup_distribution = createDatasetOfUniqueLabels(dataset['signup_distribution']);
        let payment_distribution = createDatasetOfUniqueLabels(dataset['payment_distribution']);
        let qc_distribution = null;
        if (QC_BAR_CHART_DATASET != null) {
            qc_distribution = createQcDatasetWithLabel(QC_BAR_CHART_DATASET);
            // Check if option is not available for Qc then add
            if ($('#bar_chart_sort_param_dropdown option[value="qc"]').length === 0) $('#bar_chart_sort_param_dropdown').append(`<option value="qc">QC</option>`);
            // Chenge the card title if qc data is present to draw graph
            $('#singup_payment_qc_title').html('Signup vs Payment | QC Percentage');
        } else {
            $('#qc_note').remove();
        }
        let payment_distirbution_ds = {};
        let qc_distribution_ds = {};
        $.each(payment_distribution, function(_, node) {
            if(node[1] == null) {
                payment_distirbution_ds[node[0]] = node[2];
            } else {
                payment_distirbution_ds[node[1]] = node[2];
            }
            
        });
        $.each(qc_distribution, function(_, node) {
            qc_distribution_ds[node[0]] = node[1];
            if (!(node[0] in payment_distirbution_ds)) {
                BAR_CHART_DATASETS.push({
                    'label': node[0],
                    'value': [0, 0, 0, node[1]],
                });
            }
        });
        // Just like in signup graph, we only show unknown primary name cases when there is no other option.
        // We do so here as well to keep the a synchronous idea.
        var dont_consider_unknown_device = false;                                   // Flag to decide whether no-device cases should be considered
        $.each(signup_distribution, function (_, node) {
            if(node[0] != UNKNOWN_DEVICE) {
                dont_consider_unknown_device = true;
                return false;
            }
        });

        var total_signup_volume=0, total_payment_volumne=0;
        $.each(signup_distribution, function(_, node) {
            var device_name = deviceNameInterpret(node[0], node[1]);
            // We return when device name is null. This is to keep the idea same as that of "signup_activity" and "dont_consider_unknown_device"
            if(!device_name) {
                if(dont_consider_unknown_device) {
                    // When its decided to not consider unknown device we skip it from getting considered for graph.
                    return;
                } else {
                    device_name = "Unknown Device";
                }
            }

            var signup_value = node[2];
            var payment_value = (payment_distirbution_ds[node[0]] || 0);
            let qc_value = node[1] in qc_distribution_ds ? qc_distribution_ds[node[1]] : null;
            if(node[1] != null) {
                payment_value = payment_distirbution_ds[node[1]] || 0;
            }
            total_signup_volume += signup_value;
            total_payment_volumne += payment_value;

            if(device_name in device_array_index) {
                var curr_value = BAR_CHART_DATASETS[device_array_index[device_name]].value;
                curr_value[0] += signup_value;
                curr_value[1] += payment_value;
            } else {
                BAR_CHART_DATASETS.push({
                    'label' : device_name,
                    'value': (qc_distribution == null) ? [signup_value, payment_value, 0] : [signup_value, payment_value, 0, qc_value],   // Initially difference between signup and payment value is set to be zero which will be updated when signup and payment percentage volume will be calculated.
                });
                device_array_index[device_name] = BAR_CHART_DATASETS.length-1;
            }
        });

        // Convert absolute values in BAR_CHART_DATASETS into %. Its not done while calculating because when devices get clubbed we
        // will start aggregating approximation errors.
        if (signup_distribution.length > 0) {
            BAR_CHART_DATASETS.forEach(node => {
                node['value'][0] = roundDecimals(node['value'][0]*100/total_signup_volume);
                if(total_payment_volumne)
                    // There can be cases when "total_payment_volumne" is 0 as device type may signup but not pay necessarily
                    node['value'][1] = roundDecimals(node['value'][1]*100/total_payment_volumne);
                // Difference between payment and signup volume.
                node['value'][2] = roundDecimals(node['value'][0] - node['value'][1]);
            });
        } else if ((qc_distribution != null) && (qc_distribution.length > 0)){
            $('#bar_chart_sort_param_dropdown').val('qc');
        }
    }

    BAR_CHART_DATASETS = [];
    aggregateDataByDeviceName(api_response);
    sortBarChartDataset();
    // Pagination data should be emptied for graph re-draw because in the function "drawSignupPaymentQCBarChart()",
    // we are checking for the current page number to draw plot. And empty HTML case will be treates as a case of new plot starting from page 1
    $("#signup_payment_chart_pagination_display").html('');
}

function durationChangeUpdateChart(el) {
    var card_id = $(el).parents('.card').attr('id');                                // Get current card_id
    var selected_dropdown_days = $(el)[0].value;                                    // Get day value selected in dropdown

    var url = `/wl_admin?action=${card_id}&days=${selected_dropdown_days}`;
    $.get(url, function (resp) {
        var resp_data = resp.result.data;
        if(card_id == 'user_test_attempted') {
            var show_trend_graph = $('#exam_trend_checkbox').prop('checked');
            updateGlobalLineChartDataset(resp_data[card_id]);
            drawExamAnalyticsLineGraph(card_id, show_trend_graph);
        } else {
            updateGlobalBarChartDataset(resp_data);
            drawSignupPaymentQCBarChart();
        }
    });
}

function sortParamterChangeUpdateBarChart() {
    // STEP 1: Sort dataset based on new requirement
    sortBarChartDataset();
    // STEP 2: Pagination data should be emptied for graph re-draw because in the function "drawSignupPaymentQCBarChart()",
    // we are checking for the current page number to draw plot. And empty HTML case will be treates as a case of new plot starting from page 1
    $("#signup_payment_chart_pagination_display").html('');
    // STEP 3: Plot stacked bar chart
    drawSignupPaymentQCBarChart();
}

function sortBarChartDataset(value=null) {
    if(value == null) {
        value = $("#bar_chart_sort_param_dropdown").val();                          // If value is null, get default selected value of 'Sort By' dropdown
    }
    $('#singup_payment_time_interval').parent().show()
    BAR_CHART_DATASETS.sort(function(a, b) {
        if(value == 'signup') {
            return b['value'][0] - a['value'][0];                                   // Sort by signup value
        } else if(value == 'payment') {
            return b['value'][1] - a['value'][1];                                   // Sort by payment value
        } else if (value == 'qc') {
            $('#singup_payment_time_interval').parent().hide();
            return b['value'][3] - a['value'][3];                                   // Sort by qc value
        } else {
            return (b['value'][2] - a['value'][2]);                                 // Sort by differnce between signup and payment value
        }
    });
}

function drawSignupPaymentQCBarChart(plot_direction=0) {
    /*
    This function has 2 responsibilities:
        STEP 1 - Calculate "curr_page_number" and "next_page_number" using "plot_direction". This will help in later calculations.
        STEP 2 - Update arrow display and pagination numbers on signup-payment bar-chart
        STEP 3 - Extract the current page data from "BAR_CHART_DATASETS"
        STEP 4 - Draw bar-chart

    You will also notice the argument "plot_direction". Its nature is described below:
       -1   : Plot for previous page
        0   : Keep on current page (useful when chart is drawn for first time as there is no point for previous or next)
        1   : Plot for next page
    */

    var total_pages = Math.ceil(BAR_CHART_DATASETS.length/MAX_BAR_CHART_PER_PAGE);
    var curr_page_number = null, next_page_number = null;

    if(total_pages) {
        /* STEP 1 - Calculate "curr_page_number" and "next_page_number" using "plot_direction". This will help in later calculations. */
        var pagination_data = $("#signup_payment_chart_pagination_display").html().trim();
        if(!pagination_data) {
            // This implies that its the first page as no pagination data is present
            curr_page_number = 1;
        } else {
            pagination_data = pagination_data.split('/');
            curr_page_number = parseInt(pagination_data[0]);
        }

        if(plot_direction == -1) {
            next_page_number =  Math.max(1, curr_page_number-1);
        } else if (plot_direction == 0) {
            next_page_number = curr_page_number;
        } else {
            next_page_number = Math.min(total_pages, curr_page_number+1);
        }

        if(pagination_data && curr_page_number == next_page_number) {
            // Pagination data should also be checked because for first page this data will not be present
            // And yet "curr_page_number" == "next_page_number"
            return;
        }

        /* STEP 2 - Update arrow display and pagination numbers on signup-payment bar-chart */
        if(total_pages == 1) {
            // Hide arrows parent container and pagination data
            $('.bar_chart_arrow').parent().fadeOut();
            $("#signup_payment_chart_pagination_display").fadeOut();
        } else {
            function arrowEnableDisable(arrow_id, enable_state) {
                // Function to update texture and event-listeners on arrow
                if(enable_state) {
                    $(arrow_id).removeClass("text-muted");
                    $(arrow_id).on("click");
                } else {
                    $(arrow_id).addClass("text-muted");
                    $(arrow_id).on("click");
                }
            }

            // Display arrows parent container and pagination data
            $('.bar_chart_arrow').parent().fadeIn();
            $("#signup_payment_chart_pagination_display").fadeIn();

            // Update texture and event-listeners for arrows
            var left_arrow='.bar_chart_arrow:eq(0)', right_arrow='.bar_chart_arrow:eq(1)';
            if(next_page_number > 1) {
                arrowEnableDisable(left_arrow, true);
            } else {
                arrowEnableDisable(left_arrow, false);
            }
            if(next_page_number < total_pages) {
                arrowEnableDisable(right_arrow, true);
            } else {
                arrowEnableDisable(right_arrow, false);
            }
        }
        $("#signup_payment_chart_pagination_display").html(`${next_page_number} / ${total_pages}`);

        /* STEP 3 - Extract the cutrrent page data from "BAR_CHART_DATASETS" */
        var graph_ds = {
            'labels': [],
            'datasets': [
                {
                    "label": "Payment Volume",
                    "data": [],
                    'backgroundColor': [],
                },
                {
                    "label": "Signup Volume",
                    "data": [],
                    'backgroundColor': []
                },
            ],
            'difference': []
        };


        var start_idx = (next_page_number-1)*MAX_BAR_CHART_PER_PAGE;
        // Below logic becomes relevant on last page when total value will be less than: start_idx+MAX_BAR_CHART_PER_PAGE
        var end_idx = Math.min(start_idx+MAX_BAR_CHART_PER_PAGE, BAR_CHART_DATASETS.length);
        var qc_dataset = []
        for(var idx=start_idx; idx < end_idx; idx++) {
            // Label value
            graph_ds['labels'].push(BAR_CHART_DATASETS[idx]['label']);

            // Payment Value
            graph_ds['datasets'][0]['data'].push(BAR_CHART_DATASETS[idx]['value'][1]);
            graph_ds['datasets'][0]['backgroundColor'].push("#36a2eb");

            // Signup Value
            graph_ds['datasets'][1]['data'].push(BAR_CHART_DATASETS[idx]['value'][0]);
            graph_ds['datasets'][1]['backgroundColor'].push("#ff6384");
            
            if (BAR_CHART_DATASETS[idx]['value'].length > 3) {
                // QC Value
                qc_dataset.push(BAR_CHART_DATASETS[idx]['value'][3])
            }
            // Difference Value
            graph_ds['difference'].push(BAR_CHART_DATASETS[idx]['value'][2]);
        }

        /* STEP 4 - Draw bar-chart */
        var points_area_constant = 30;
        var canvass_width = points_area_constant*graph_ds['labels'].length;
        var container_width = $('#payment_vs_signup_graph .card-body').width();

        if (canvass_width > container_width) {
            $('#payment_vs_signup_graph .canvasAreaWrapper').css('width', canvass_width);
        } else {
            // This is also important when graph is re-drawn, so that original bigger width can be reduced
            $('#payment_vs_signup_graph .canvasAreaWrapper').css('width', container_width);
        }
        $('#payment_vs_signup_graph .canvasAreaWrapper canvas').prop('height', 400);             // Explicit height setting

        // Showing graph initially makes the graph animation visible
        $('#payment_vs_signup_graph').fadeIn();                         // Show card
        $('#payment_vs_signup_graph .canvasAreaWrapper').fadeIn();      // Show canvas
        $('#payment_vs_signup_graph .no_data').hide();                  // Hide no-data message

        // Destroy chart if already present
        if(BAR_CHART_INSTANCE) {
            BAR_CHART_INSTANCE.destroy();
        }

        // Draw chart
        BAR_CHART_INSTANCE = new Chart($('#payment_vs_signup_graph canvas'), {
            responsive: true,
            type: 'bar',
            data: graph_ds,
            options: {
                scales: {
                    xAxes: [{
                        display: true,
                        maxBarThickness: 30,
                        stacked: true,
                        ticks: {
                            callback: function(label) {
                                let max_character_length = 15;
                                if(label.length > max_character_length) {
                                    // Remove every word in brackets
                                    label = label.split('(')[0];
                                    if(label.length > max_character_length) {
                                        // If label length is still greater than allowed length than split the name from space and two only first two words and if the second word is '-' take third word also.
                                        // Remove "com.edugorilla" from the label name
                                        label = label.split(' ')
                                        let new_label = label[0];
                                        if(label.length > 1) {
                                            new_label = `${new_label}${label[1] != '/'? ` ${label[1]}`: ''}${label[1] == '-' ? ` ${label[2]}`: ''}`;
                                        }
                                        label = new_label;
                                        // If the label length is still greater than max_character_length then add '...' after certain limit but still making sure that the max character length should remain 15
                                        if(label.length > max_character_length) {
                                            label = label.slice(0, max_character_length - 3) + '...';
                                        }
                                    }
                                }
                                return label;
                            }
                        },
                    }],
                    yAxes: [{
                        stacked: false,
                        ticks: {
                            callback: function (value) {
                                return `${value}%`;
                            }
                        }
                    }]
                },
                tooltips: {
                    mode: 'label',
                    callbacks: {
                        title: function(tooltipItem, data){
                            // Tooltip title is update by the xaxis label, as the xaxis label is changed, we have to update the xaxis label from the actual dataset label
                            return data.labels[tooltipItem[0].index];
                        },
                        footer: function(tooltipItem, data) {
                            let difference = data.difference[tooltipItem[0]['index']];
                            return `Difference: ${difference}%`;
                        },
                        label: function(tooltipItem, data) {
                            // We are re-arranging the tool-tip information to make the "difference paramter" goto-bottom for more user-friendly experience
                            // This is done here because we cannot change the data stack order in "graph_ds"
                            if(tooltipItem.datasetIndex == 0) {
                                tooltipItem.datasetIndex = 1;
                            } else if(tooltipItem.datasetIndex == 1) {
                                tooltipItem.datasetIndex = 0
                            }
                            var label_name = data.datasets[tooltipItem.datasetIndex].label;
                            var label_value = data.datasets[tooltipItem.datasetIndex].data[tooltipItem['index']];
                            return `${label_name}: ${label_value}%`;
                        },
                        labelColor: function(tooltipItem, chart) {
                            // Since tooltip for the signup and payment datasets are re-arranged, which makes legend-color and label-color for these datasets 
                            // inconsistent. Hence it is important to re-arrange their label-color as well, so as to make sure their consistency with 
                            // legend-color doesn't break.
                            var index = tooltipItem.datasetIndex;
                            if(tooltipItem.datasetIndex == 0) {
                                index = 1;
                            } else if(tooltipItem.datasetIndex == 1) {
                                index = 0;
                            }
                            var bg_color = chart.config.data.datasets[index].backgroundColor[tooltipItem['index']];
                            return { backgroundColor : bg_color }
                        }
                    }
                },
                maintainAspectRatio: false,         // We set the height & width explicitly to achieve a consistent, non-cluttered look. So no need for this parameter.,
            },
            plugins : {
                afterDatasetsDraw: function (context, easing) {
                    var ctx = context.chart.ctx;
                    let datasets = context.data.datasets;
                    let labels = context.data.labels;
                    for (var i = 0; i < datasets[0].data.length; i++) {
                        // Get the dataset which have current value maximun to set the qc percentage label on top of hieghst volume
                        let dataset = datasets[[datasets[0].data[i], datasets[1].data[i]].indexOf(Math.max(datasets[0].data[i], datasets[1].data[i]))];
                        if (!(qc_dataset[i] == null) && (qc_dataset[i] != 0 || dataset.data[i] != 0)) {
                        var model = dataset._meta[Object.keys(dataset._meta)[0]].data[i]._model;
                        var textY = model.y + (dataset.type == "line" ? -3 : 15);

                        // Given default fontsize(12) and fontstyle as 'normal' and font family default
                        ctx.font = Chart.helpers.fontString(Chart.defaults.global.defaultFontSize, 'normal', Chart.defaults.global.defaultFontFamily);
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'top';
                        ctx.fillStyle ="green";                     // Color of label text
                        ctx.save();
                        ctx.translate(model.x, textY-28);           // Set x and y alignment for the text
                        ctx.fillText(qc_dataset[i] + '%', 0, 0);
                        ctx.restore();
                        }
                    }
                },
                beforeInit: function(chart, options) {
                    chart.legend.afterFit = function() {
                      this.height = this.height + 15;
                    };
                  }
            }
        });

    } else {
        $('.bar_chart_arrow').parent().fadeOut();                       // Hide arrow container
        $("#signup_payment_chart_pagination_display").fadeOut();        // Hide pagination container
        $('#payment_vs_signup_graph').fadeIn();                         // Show card
        $("#payment_vs_signup_graph .canvasAreaWrapper").fadeOut();     // Hide canvass
        $("#payment_vs_signup_graph .no_data").fadeIn(500);             // Show no-data message
    }
    // BAR_CHART_INSTANCE.legend.marginTop = 100
}

//##########################################################################################################################################

//########################################################## PIE CHART #####################################################################

function updateGlobalPieChartDataset(api_response, days) {
    /* This is one of the most crucial function that aggregates all the child functions used to generate PieChart DS for various situations */

    function prepareFreeTestPieChartDS(data) {
       function generateSortedPieChartDS(dataset) {
            /*
            Based on standard DS this function creates a chartJS consumable dataset.
            The input standatd DS is of the following format: {label_1: count_1, label_2: count_2, ... }
            Ex. Input standrad DS generated by function "prepareDevicePieChartDS()"
            */
            var sortable = [], total_value = 0;
            $.each(dataset, function(key, value) {
                sortable.push([key, value]);
                total_value += value;
            })
            sortable = sortable.sort(function(a, b) {
                return b[1] - a[1];
            });
            // re-organize into form structure consumable by chart.js
            var pie_chart_ds = {
                'data_names': [],
                'data_values': [],
            };
            $.each(sortable, function(_, data) {
                pie_chart_ds['data_names'].push(data[0]);
                pie_chart_ds['data_values'].push(parseFloat(((data[1] / total_value) * 100).toFixed(2)));
            });
            return pie_chart_ds;
        }

        var data_grouped_by_platform = {};
        var data_grouped_by_exam = {};
        var total = 0;
        $.each(data, function(_, node) {
            var platform = node[1].trim();
            if(platform == UNKNOWN_DEVICE) return;
            platform = getNiceName(platform);

            if(!(platform in data_grouped_by_platform)) {
                data_grouped_by_platform[platform] = 0;
                data_grouped_by_exam[platform] = {};
            }
            data_grouped_by_platform[platform] += node[2];
            total += node[2];
            if(!(node[0] in data_grouped_by_exam[platform])) {
                data_grouped_by_exam[platform][node[0]] = 0;
            }
            data_grouped_by_exam[platform][node[0]] += node[2];
        });
        $.each(data_grouped_by_exam, function(platform, node) {
            data_grouped_by_exam[platform] = generateSortedPieChartDS(node, data_grouped_by_platform[platform]);
        });
        var final_device_dist = {
            'data_grouped_by_platform': generateSortedPieChartDS(data_grouped_by_platform, total),
            'data_grouped_by_l2': data_grouped_by_exam
        };
        return final_device_dist;
    }

    function prepareDevicePieChartDS(data) {
        /*
        The dataset created by this function has the adavantage of generating 2 pie charts that can be connected with each other.
        The first dataset can be created by "device_dist". And for each of the key in it, we have another DS "device_label_dist"
        which even stores more detail of that device type. And both of them are stored in a way that it can be directly passed to function drawPieChart()

        It has following steps:
            1. Decide whether to consider empty devices
                If any known device is found then unknown devices will not be displayed on pie chart.
                This is just a backward support for datasets that didn't have any device data
            2. Group data by devices
            3. Group data by more finer details of labels associated with each of the devices in previous step
        */

       function createDatasetOfUniqueLabels(dataset) {
            // Dataset may contain L2 exams of same name (if there is any L3 app). That's why it gets necessary to make each L2 exam name unique by appending package_name next to it enclosed in
            // brackets, for e.g., L2_exam (package_name). Also if L2_name does not exist (for main app) then we will show only package_name
            let label_cnt_ds = {};
            $.each(dataset, function(_, node) {
                if(node[2] == null) {
                    return;
                }
                if(!(node[2] in label_cnt_ds)) {
                    label_cnt_ds[node[2]] = new Set();
                }
                label_cnt_ds[node[2]].add(node[1]);
            });
            // Create a dataset for unique label of structure, similar to [ [xda_device, new_unique_label, count, app_package_name] ]
            let unique_label_dataset = [];
            $.each(dataset, function(_, node) {
                if(node[2] == null) {
                    if ($('select[name="payment_graph_type"]').val() == 'amount') {
                        unique_label_dataset.push([node[0], node[1], node[3], node[1], node[4]]);
                    } else {
                        unique_label_dataset.push([node[0], node[1], node[3], node[1]]);
                    }
                    return;
                }
                let new_label = node[2];
                if(label_cnt_ds[node[2]].size > 1) {
                    // If there is more than one L1 exam for a specific L2 exam then add L1 exam name next to L2 exam name
                    new_label += ` (${node[1]})`;
                }
                if ($('select[name="payment_graph_type"]').val() == 'amount') {
                    unique_label_dataset.push([node[0], new_label, node[3], node[1], node[4]]);
                } else {
                    unique_label_dataset.push([node[0], new_label, node[3], node[1]]);
                }
            });
            return unique_label_dataset;
        }

        function generateSortedDevcePieChartDS(dataset) {
            let sortable = [], total_value = 0;
            $.each(dataset, function(key, value) {
                sortable.push([key, value]);
                total_value += value;
            })
            sortable = sortable.sort(function(a, b) {
                return b[1] - a[1];
            });
            // re-organize into form structure consumable by chart.js
            let pie_chart_ds = {
                'data_names': [],
                'data_values': [],
            };
            $.each(sortable, function(_, data) {
                pie_chart_ds['data_names'].push(data[0]);
                pie_chart_ds['data_values'].push(parseFloat(((data[1] / total_value) * 100).toFixed(2)));
            });
            return pie_chart_ds;
        }

        function generateSortedLabelPieChartDS(dataset) {
            let sortable = [], total_value = 0;
            $.each(dataset, function(key, node) {
                if (node.hasOwnProperty('count')) {
                    sortable.push([key, node['package'], node['value'], node['count']]);
                } else {
                    sortable.push([key, node['package'], node['value']]);
                }
                total_value += node['value'];
            })
            sortable = sortable.sort(function(a, b) {
                return b[2] - a[2];
            });
            // re-organize into form structure consumable by chart.js
            let pie_chart_ds = {
                'data_names': [],
                'data_values': [],
                'packages': [],
            };
            let download_report = []
            $.each(sortable, function(_, data) {
                pie_chart_ds['data_names'].push(data[0]);
                let percentage_vlaue = parseFloat(((data[2] / total_value) * 100).toFixed(2))
                pie_chart_ds['data_values'].push(percentage_vlaue);
                pie_chart_ds['packages'].push(data[1]);
                download_report.push(data.length==4 ? [data[0], percentage_vlaue, data[2], data[3]] : [data[0], percentage_vlaue, data[2]])

            });
            let pie_chart_and_download_ds = {
                'pie_chart_ds': pie_chart_ds,
                'download_report' : download_report
            };
            return pie_chart_and_download_ds;
        }

        data = createDatasetOfUniqueLabels(data);
        var data_grouped_by_device = {};
        var data_grouped_by_label = {};
        var dont_consider_unknown_device = false;

        $.each(data, function (_, node) {
            if(node[0] != UNKNOWN_DEVICE) {
                dont_consider_unknown_device = true;
                return false;
            }
        });
        $.each(data, function (_, node) {
            var device = node[0];
            // Device label grouping
            if(device.trim() == UNKNOWN_DEVICE) {
                // EMpty device cases are delat here
                if(dont_consider_unknown_device) {
                    // Don't entertain these cases when there are devices with names
                    // Empty device names are not entertained becuase they are coming from time when device capturing ws not enabled
                    return;
                } else {
                    // In these we entertain the empty data because it was concluded there are no devices with a non-empty name.
                    device = "Unknown Device";
                }
            }
            device = getNiceName(device);
            if(!(device in data_grouped_by_device)) {
                data_grouped_by_device[device] = 0;
            }
            data_grouped_by_device[device] += node[2];
            // device package cannot be empty, if not given there will be '-'. Ignore all these packages  
            if(node[1] == null || node[1] == '-') {
                return;
            }
            var android_package = node[1];
            // Device label grouping
            if(!(device in data_grouped_by_label)) {
                data_grouped_by_label[device] = {};
            }
            if(!(android_package in data_grouped_by_label[device])) {
                if (node.length == 5) {
                    data_grouped_by_label[device][android_package] = {
                        'package': node[3],
                        'value': 0,
                        'count': node[4]
                    };
                } else {
                    data_grouped_by_label[device][android_package] = {
                        'package': node[3],
                        'value': 0,
                    };
                }
            }
            data_grouped_by_label[device][android_package]['value'] += node[2];
        });
        // Convert the aggregated data in chart.js pie chart consumable format
        var final_device_dist = {
            'device_dist': {},
            'device_label_dist': {}
        };
        let download_data = null;
        final_device_dist['device_dist'] = generateSortedDevcePieChartDS(data_grouped_by_device);
        $.each(data_grouped_by_label, function(device, node) {
            let data = generateSortedLabelPieChartDS(node);
            final_device_dist['device_label_dist'][device] = data['pie_chart_ds'];
            download_data = data['download_report']
        });
        return {'final_device_dist': final_device_dist, 'download_data': download_data};
    }


    function prepareExamPieChartDS(data) {
        let total_value = 0;
        $.each(data, function(_, node) {
            total_value += node[1];
        });
        data = data.sort(function(a, b) {
            return b[1] - a[1];
        });
        // re-organize into form structure consumable by chart.js
        let pie_chart_ds = {
            'data_names': [],
            'data_values': [],
        };
        $.each(data, function(_, data) {
            pie_chart_ds['data_names'].push(data[0]);
            pie_chart_ds['data_values'].push(parseFloat(((data[1] / total_value) * 100).toFixed(2)));
        });
        return pie_chart_ds;
    }

    /*
    The keys presence is checked in API response befoe updating the global dataset because this function "updateGlobalPieChartDataset()" can also be called by individual cards after time duration change.
    In such cases data is retrieved only for those cards only and other keys are empty. Hence it prevents un-necessary over-writes.
    */

    // Exam Dataset
    if(api_response['exam_distribution'] != null) {
        PIE_CHART_DATASETS['exam_distribution'] = prepareExamPieChartDS(api_response['exam_distribution']);
    }

    // Signup Dataset
    if(api_response['signup_distribution'] != null) {
        let data = prepareDevicePieChartDS(api_response['signup_distribution']);;
        PIE_CHART_DATASETS['signup_distribution'] = data['final_device_dist'];
        PIE_CHART_DATASETS['signup_download_data'] = data['download_data'];
    }

    // Payment Dataset
    if(api_response['payment_distribution'] != null) {
        let data = prepareDevicePieChartDS(api_response['payment_distribution']);;
        PIE_CHART_DATASETS['payment_distribution'] = data['final_device_dist'];
        PIE_CHART_DATASETS['payment_download_data'] = data['download_data'];
    }

    // Free Test Dataset
    if(api_response['free_tests_attempted_distribution'] != null) {
        PIE_CHART_DATASETS['free_tests_attempted_distribution'] = prepareFreeTestPieChartDS(api_response['free_tests_attempted_distribution']['data']);
        // Update last_update_date
        updateLastUpdateDate('free_tests_attempted_distribution', api_response['free_tests_attempted_distribution']['last_update_date']);
    }
    PIE_CHART_DATASETS['current_days'] = days;
}

function directDrawPieChart(card_id) {
    chart_class_name = `chart_level_0`;
    var canvas_wrapper_node = $(`#${card_id} .${chart_class_name}`);
    if(card_id == 'exam_distribution') {
        drawPieChart(PIE_CHART_DATASETS[card_id], canvas_wrapper_node);
    } else if(card_id == 'signup_distribution') {
        drawPieChart(PIE_CHART_DATASETS[card_id]['device_dist'], canvas_wrapper_node, true);
    } else if(card_id == 'payment_distribution') {
        drawPieChart(PIE_CHART_DATASETS[card_id]['device_dist'], canvas_wrapper_node, true);
    } else if(card_id == 'free_tests_attempted_distribution') {
        drawPieChart(PIE_CHART_DATASETS[card_id]['data_grouped_by_platform'], canvas_wrapper_node, true);
    }
}

function clickEventDrawPieChart(evt, el, chart_level=0, curr_label=null, toggle=true) {
    /*
    This function draws the next graph in succession and toggles the state of existing graphs.
    In certain situation like autmatoed updating the graph, we might need to call it automatically. In suce cases, we
    exclusively pass "curr_label".

    Also we have the argument "toggle" for cases when we update the current chart, while updating others in background.
    This happens for cases when we are in the inner levels, and clickEventDrawPieChart() is explicitly called from "UpdatePieChart()"
    */
    if(!curr_label) {
        // If current click label is not exclusively passed, obtain it from the click event
        var activePoints = $(el).data('graph').getElementsAtEvent(evt);
        if(activePoints.length) {
            var curr_label = $(el).data('graph').data.labels[activePoints[0]["_index"]];
        }
    }

    if(curr_label) {
        var hover=false;
        // ###########################################################
        var card_id = $(el).parents('.card').attr('id');                            // Get current card_id
        PIE_CHART_CLICK_STATE_LABEL[card_id][chart_level] = curr_label;             // Save the current selection label for later use
        // ###########################################################
        if(card_id == 'free_tests_attempted_distribution') {
            if(chart_level == 0) {
                dataset = PIE_CHART_DATASETS[card_id]['data_grouped_by_l2'][curr_label];
            }
        } else {
            dataset = PIE_CHART_DATASETS[card_id]['device_label_dist'][curr_label];
        }
        var next_chart_node = $(`#${card_id} .chart_level_${chart_level+1}`);
        if(toggle) {
            // Toggle Charts and Back Arrows. We might want to skip this step when label is exclusively passed and
            // we want to updatet the current grap only in a visible manner, while updating others in the background
            var curr_arrow_node = $(`#${card_id} .arrow_level_${chart_level}`);
            var next_arrow_node = $(`#${card_id} .arrow_level_${chart_level+1}`);
            toggleNodes(curr_arrow_node, next_arrow_node);                          // Make current level arrow invisible, and next visible
            toggleNodes($(el).parent(), next_chart_node);                           // Hide current Pie-chart wrapper, and make the next one 
            $(`#${card_id}_download_csv_btn`).css('display', 'inline-block');
        }
        // Draw pie charts
        drawPieChart(dataset, next_chart_node, hover);                              // Draw next pie chart, as it gets destroyed
    }
}

function backArrowClick(object, level=1) {
    var card_id = $(object).parents('.card').attr('id');
    var curr_arrow_node = $(`#${card_id} .arrow_level_${level}`);
    var prev_arrow_node = $(`#${card_id} .arrow_level_${level-1}`);
    var curr_chart_node = $(`#${card_id} .chart_level_${level}`);
    var prev_chart_node = $(`#${card_id} .chart_level_${level-1}`);
    toggleNodes(curr_chart_node, prev_arrow_node);                                  // Toggle arrow display
    toggleNodes(curr_arrow_node, prev_chart_node);                                  // Toggle pie-chart display
    // Destroy the inner pie-chart to clean memory
    var curr_graph_el = curr_chart_node.find('canvas').data('graph');
    if(curr_graph_el) {
        curr_graph_el.destroy();        // Destroy graph if exist
    }
    // Delete saved state of pie chart
    delete PIE_CHART_CLICK_STATE_LABEL[card_id][level-1];
    $(`#${card_id}_download_csv_btn`).css('display', 'none');
}

function updatePieChart(el) {
    /* Function to update pie chart based on the days change */
    var card_id = $(el).parents('.card').attr('id');                                // Get current card_id
    var chart_level = Object.keys(PIE_CHART_CLICK_STATE_LABEL[card_id]).length;     // Get current level of pie chart
    var selected_dropdown_days = $(`#${card_id} .time_interval`)[0].value;          // Get day value selected in dropdown
    var extra_args = "";
    if(card_id == 'payment_distribution') {
        var payment_graph_type = $('select[name="payment_graph_type"]').val();
        extra_args = `payment_graph_type=${payment_graph_type}`;
    }
    var url = `/wl_admin?action=${card_id}&days=${selected_dropdown_days}&${extra_args}`;
    $.get(url, function (resp) {
        var resp_data = resp.result.data;
        updateGlobalPieChartDataset(resp_data, selected_dropdown_days);
        // Redraw all graphs in the card
        var curr_level = chart_level;
        for(; curr_level >=0; curr_level--) {
            if(curr_level == 0) {
                directDrawPieChart(card_id);
            } else {
                // We need to get the canvas object to properly call the function "clickEventDrawPieChart()"
                var prev_label = PIE_CHART_CLICK_STATE_LABEL[card_id][curr_level-1];
                var prev_canvas = $(`#${card_id} .chart_level_${curr_level-1}`);
                clickEventDrawPieChart(null, prev_canvas, curr_level-1, prev_label, toggle=false);
            }
        }
    });
}

function drawPieChart(dataset, canvas_wrapper_node, pointer_on_hover=false) {
    var canvas_node = canvas_wrapper_node.find('canvas')
    // Destroy existing chart of already exists
    if(canvas_node.data('graph')) {
        canvas_node.data('graph').destroy();
    }
    // Funtion to draw pie chart on Canvas
    if (dataset != undefined && dataset.data_values.length) {
        var drawPieChart = new Chart(canvas_node, {
            type: 'pie',
            animationEnabled: true,
            data: {
                datasets: [{
                    data: dataset.data_values,
                    backgroundColor: dataset.bg_colors,
                }],
                labels: dataset.data_names,
                packages: dataset.packages
            },
            options: {
                tooltips: {
                   callbacks: {
                       label: function(tooltipItem, data) {
                           return data.labels[tooltipItem.index] + ": " +data.datasets[0].data[tooltipItem.index] + "%";
                       },
                   },
                },
                responsive: true,
                legend: {
                    display: false,
                },
                legendCallback: function(chart) {
                    var text = [];
                    if(chart.legend.legendItems.length > 10) {
                        canvas_wrapper_node.find('div').css('height', "80px");
                    }
                    $(chart.legend.legendItems).each(function(index, legend) {
                        text.push(`<div style="padding:0 5px;display:inline-block;">`);
                        text.push('<span style="background-color:' + legend.fillStyle + ';"></span>');
                        text.push(legend.text);
                        text.push("</div> ");
                    });
                    return text.join("");
                },
                hover: {
                    onHover: function(e, el) {
                        if(pointer_on_hover) canvas_node.css("cursor", el[0] ? "pointer" : "default");
                    }
                },
                plugins: {
                    colorschemes: {
                        scheme: 'tableau.Classic10',
                    }
                }
            }
        });
        if(canvas_wrapper_node.parent().find('.no_data').is(':visible')) {
            // Only make the graph visible when it was hidden out due to absence of data.
            // Because a graph may also be in hidden state when user choose to enter inside it
            canvas_wrapper_node.parent().find('.no_data').hide();
            canvas_wrapper_node.fadeIn();
        }
        canvas_wrapper_node.find('div').html(drawPieChart.generateLegend());    // Update legend
        canvas_node.data('graph', drawPieChart);                                // Draw chart
    } else {
        var chart_element = canvas_wrapper_node.parents('.card');
        if(chart_element.find('.arrow_level_1').is(':visible')) {
            chart_element.find('.arrow_level_1').trigger('click');
        } else {
            canvas_wrapper_node.fadeOut(400, function() {
                chart_element.find('.no_data').fadeIn();                        // Show no-data message
            });
        }
    }
}


// ####################### UTILITY FUNCTIONS ##################################


function redirectToAnalyticsPage(evt, el, package=true) {
    // This function will redirect to student/payment analytics page with query arguments device and days.
    var id = $(el).parents('.card').attr('id'); 
    var canvas_wrapper_class = $(el).parent()[0].className; 
    var no_of_days = $(`#${id} .time_interval`).val();
    var activePoints = $(`#${id} .${canvas_wrapper_class} canvas`).data('graph').getElementsAtEvent(evt);

    if(activePoints.length) {
        let primary_device = PIE_CHART_CLICK_STATE_LABEL[id][0].trim().toLowerCase();
        let clickedElementindex = activePoints[0]["_index"];
        if(package) {
            let app_package = $(`#${id} .${canvas_wrapper_class} canvas`).data('graph').data.packages[clickedElementindex];
            app_package = app_package.split('.')[2];
            window.location = `${CARD_ID_URL_MAP[id]}?primary_device=${primary_device}&device=${app_package}&days=${no_of_days}`;
        } else {
            let exam_name = $(`#${id} .${canvas_wrapper_class} canvas`).data('graph').data.labels[clickedElementindex];
            exam_name = encodeURIComponent(exam_name);
            window.location = `${CARD_ID_URL_MAP[id]}?primary_device=${primary_device}&exam=${exam_name}&days=${no_of_days}`;
        }
    }
}

function redirectToExamSummary(evt, el) {
    let main_domain = 'testseries.edugorilla.com';
    if(!location.hostname.includes(main_domain)) {
        // Redirect should occur only on main domain
        return;
    }

    let id = $(el).parents('.card').attr('id'); 
    let no_of_days = $(`#${id} .time_interval`).val();
    let activePoints = BAR_CHART_INSTANCE.getElementsAtEvent(evt);
    if(activePoints.length) {
        let label = activePoints[0]._model.label.toLowerCase();
        window.location = `/wl_admin/analytics/exam_summary?exam_name=${label}&days=${no_of_days}`;
    }
}

function toggleNodes(curr_wrapper_node, next_wrapper_node) {
    /* Handy function to hide the current passed node, and show the next node */
    curr_wrapper_node.hide();
    next_wrapper_node.fadeIn();
}

function downloadReport(id=null) {
    if (id) {
        let download_data = PIE_CHART_DATASETS[id + '_download_data']
        let filename = `${id}_report_(${PIE_CHART_DATASETS['current_days']} days).csv`;
        let csvData = null;
        if (id == 'payment' && $('select[name="payment_graph_type"]').val() == 'amount') {
            let csvColumnNames = 'Exam Name,amount,Percentage,user_count\n';
            csvData = csvColumnNames;
            $.each(download_data, function(_, value) {
                csvData += `"${value[0]}","${value[2]}","${value[1]}","${value[3]}"\n` 
            });
        } else {
            let csvColumnNames = 'Exam Name,User Count,Percentage\n';
            csvData = csvColumnNames;
            $.each(download_data, function(_, value) {
                csvData += `"${value[0]}","${value[2]}","${value[1]}"\n` 
            });
        }
        // Check if the element is already in DOM
        if (!document.getElementById("csvHiddenLink")) {
            $('body').append('<a id="csvHiddenLink" hidden>hidden</a>');                    // Need to append a hidden link in present DOM
        }
        var hiddenElement = document.getElementById("csvHiddenLink");
        hiddenElement.href = 'data:text/csv;charset=utf-8,' + encodeURI(csvData);           // Add the string formated payment data into the href in encoded URI format
        hiddenElement.target = '_blank';
        hiddenElement.download = filename;                                                  // File name
        hiddenElement.click();                                                              // Auto click the hidden link to generate the CSV fil
    } else {
        generateAlert(false, "Data not available")
    }
}
function updateDaysDropdown() {
    // The data for the free_test_attempted and user_test_attempted graphs will be fetched according to the "no of days" mentioned here.
    // Any change in "no of days" here, will require an update in logic of "autoUpdatePortalCachedData.py"
    var html = `
        <option value="0"> Today </option>
        <option value="1"> Yesterday </option>
        <option value="3"> 3 Days </option>
        <option value="7"> 1 Week </option>
        <option value="14"> 2 Weeks </option>
        <option value="30"> 1 Month </option>
        <option value="60"> 2 Months </option>
        <option value="90"> 3 Months </option>
        <option value="180"> 6 Months </option>
        <option value="365"> 1 Year </option>
    `;
    $('.time_interval').html(html);

    // Remove Today from days dropdown for "free_test_attempted graph" and "user_test_attempted" graph because data for "today" for these two graph cannot be fetched directly due to higher response time.
    $('#free_tests_attempted_distribution .time_interval option[value="0"]').remove();
    $('#user_test_attempted .time_interval option[value="0"]').remove();
}

function updateNoActivityHTML() {
    var html = `
        <div class="text-center">
            <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
            <div class="text-muted">No Activity</div>
        </div>`;
    $('.no_data').html(html);
}

/* Initial function for static color generation
function getRandomColorHex1(name) {
    var hex = "",
        color = "#";
    for (var i = 1; i <= 6; i++) {
        color += name.charCodeAt(i - 1);
    }
    return color;
}
*/

function sessionStorageDataCheckAndRestore() {
    var SESSION_STORE_KEY_NAME = 'EDUGORILLA_NOTIFICATION_DATA';
    if (sessionStorage.getItem(SESSION_STORE_KEY_NAME)) {
        var sess_json = JSON.parse(sessionStorage.getItem(SESSION_STORE_KEY_NAME));
        var time_gap = (new Date().getTime() - sess_json.DUMP_TIME) / 1000;
        if (time_gap < sess_json.STORE_AGE) {
            $(".egAlertTop strong").html(sess_json.MSG);
            $(".egAlertTop").fadeIn(1000).delay(2000).fadeOut();
        }
        sessionStorage.removeItem(SESSION_STORE_KEY_NAME);
    }
}

function getNiceName(word) {
    if(word == 'sso')         return 'SSO';                         // Change "sso" to "SSO"
    if(word == 'web_mobile')  return 'Mobile Site';                 // Change "web_mobile" to "Mobile Site"
    if(word == 'web_desktop') return 'Desktop Site';                // Change "web_desktop" to "Desktop Site"

    // Convert word of format like "abc_def_ghi" to "abc def ghi"
    word = word.split('_').join(' ');
    word = word.replace(/\w\S*/g, function(txt) {
        // Capitalize first letter of each word separated by space
        return txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase();
    });
    return word;
}

function getTimeDifferenceFromCurrentTime(date) {
    // This time difference function is different from other in a way that it shows 2 units of delay at the same time
    var difference_ms = (new Date()).getTime() - date.getTime();
    var combination_pairs = {
        'second': [CONST_SEC, null, null],
        'minute': [CONST_MIN, CONST_SEC, 'second'],
        'hour': [CONST_HOUR, CONST_MIN, 'minute'],
        'day': [CONST_DAY, CONST_HOUR, 'hour'],
        'month': [CONST_MONTH, CONST_DAY, 'day']
    }
    if(difference_ms < CONST_MIN) {
        return genMessage('second');
    } else if(difference_ms < CONST_HOUR) {
        return genMessage('minute');
    } else if(difference_ms < CONST_DAY) {
        return genMessage('hour');
    } else if(difference_ms < CONST_MONTH) {
        return genMessage('day');
    } else {
        return genMessage('month');
    }

    function genMessage(unit) {
        var handle = combination_pairs[unit]; var unit_val = Math.floor(difference_ms / handle[0]);
        if(handle[1]) {
            var remainder = Math.round((difference_ms-unit_val*handle[0]) / handle[1]);
            if(remainder > 0) {
                return `${unit_val} ${unit}${unit_val > 1 ? 's':''} ${remainder} ${handle[2]}${remainder > 1 ? 's':''}`;
            }
        }
        return `${unit_val} ${unit}${unit_val > 1 ? 's':''}`;
    }
}

function updateLastUpdateDate(card_id, last_update_date) {
    let convertToTimestamp = (str_date) => new Date(str_date.split('.')[0].replace(/\-/g, ' ') + " UTC");
    last_updated_date = convertToTimestamp(last_update_date);
    let message = `(Last Updated: ${getTimeDifferenceFromCurrentTime(last_updated_date)} ago)`;
    $(`#${card_id} .data_last_fetch`).html(message);
}

function consumedCouponProgressBarData() {
    let url = "/wl_admin/coupons/status?action=get_coupon_status_data";
    let total_consumed_coupons = 0;
    let total_issued_coupons = 0;
    $.get(url, function(resp) {
        let data = resp.result.data.testseries_coupon;
        if (data.length) {
            $.each(data, function(_, row) {
                total_issued_coupons += row[2];
                total_consumed_coupons +=  row[2] - row[3];  
            });
        }
        let consumed_coupons_percentage = Math.round((total_consumed_coupons/total_issued_coupons)*100);
        $('#coupon_status_bar').css('width',`${consumed_coupons_percentage}%`);
        $('#coupon_status_percentage').html(`${consumed_coupons_percentage}%`);
        $('#consumed_coupons_count').html(`${total_consumed_coupons} coupons out of ${total_issued_coupons}`);
        if (consumed_coupons_percentage >= 90) {
            $('#consumed_coupons_progress_bar .card-body .canvasWrapper').append(`<div class="text-center mt-3" id="coupon_purchase_button">
                                                                                       <a href="/wl_admin/coupons/status" class="btn btn-sm btn-primary">
                                                                                          <i class="fa fa-dot-circle-o"></i> <span>Purchase Coupons</span>
                                                                                       </a>
                                                                                  </div>`);
        }
    });
}
