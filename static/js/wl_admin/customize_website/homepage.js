"use strict";
let EXAM_CARD_COUNT = 0
const PERCENT_DROPDOWN_VALUES = [0.01, 0.05, 0.10, 0.50, 1, 5, 10, 20, 40, 60, 80, 100];
const TEMPLATE_INITIALIZATION_STATE = {
    '1': false,
    '2': false,
}
let BLOCK_DRAG_HAPPENED_BY_USER = false;
let LAST_AUTOSCROLL_TIMESTAMP = 0;

window.onload = init();

function activeTemplate() {
    return $('#template_activation_button').data().active_template;
}
function init() {
    let allowed_client_homepage_customisation = ["testseries.edugorilla.com", "exams.sdcampus.com", "chemtut.info", "amaracademy.co.in", "studententrance.com", "edu.incredibleielts.co.in", "www.klearedu.com", "www.theelegancestore.co.in", "mocktest.karangalinstitution.in", "www.courtgenic.com", "neetabhivrudhi.com", "skillunicorn.com", "www.thecuelearn.com", "exams.qprep.in", "guidezoneacademy.info", "intellectclasses.in", "cmcdps.com", "www.edpathshala.in", "1729classes.com", "www.flyair.in.net", "www.aviabacusandvedicmathsinstitute.com", "thestarstudy.com", "mocktests.sspsindia.in", "powerwings.co.in", "priyaseducationhouse.com", "idealacademyknw.in", "apexeducation.xyz", "www.jharkhandwala.in", "www.cdlb.co.in", "shikshagrow.com", "tdsinstitute.com", "kivimedichem.in", "ajstudentforum.co.in", "www.primeacademy.app", "prep.koutilya.guru", "www.everest360classes.com", "vedimo.in", "edubirds.in", "rdionline.in", "slotansolution.com", "upwalesir.online", "wavestutorials.com", "draftncraft.in", "saraswaticlasses.in", "tuitionadda.com", "prep.myneighbourhoodtutor.com", "edu.classuplive.com", "twinsisstudy.in", "fusiongrowth.org.in", "exams.classam.com", "wonderfulmindsinstitute.com", "raghaveducon.com", "studystore.in", "primelearninginstitute.com", "rugvedha.in", "learnsuccess.in", "moohdrah.com", "theskysays.com", "learnatcharteredtransizen.com", "app.examgram.in", "maxnxt.in", "iitneetchemistry.online", "test-series.iastarget.com", "nihalacademy.info", "mocktest.meritline.co.in", "eklavyaacademy.co.in", "thesuccssed.com", "aiiesinstitute.site", "test.theonlinehub.co.in", "aacharyaacademy.in", "examprep.collinsedtech.com", "pivinituhh.com", "testportal.careeraim.net", "testseries.nedc.org.in", "newgyangangaschool.in", "educrux.in", "test.studypillar.com", "onlineadhyayan.com", "myexams.co.in", "teacherscorner.in", "edugravity.in", "adarshclasses.com", "ziraedtech.com", "studies-today.com", "examzeal.com", "eduoxford.in", "on.onlinekalvi.in", "exam.idreamgroup.org", "shclasses.in", "smarttutoring.in", "estudy.trackqc.com", "studypointlakhimpur.com", "testvista.in", "studypoint.makingspark.in", "nmeptraining.narayanamepblr.com", "rishikulgroupofinstitutions.org", "dishahub.com", "prachiclasses.co.in", "auinstitute.co.in", "examcheck.in", "tirupaticoaching.com", "kccstudypoint.com", "youngkalam.in", "granthedu.com", "cwtestzone.com", "nimbs.co.in", "educatorachiever.co.in", "crackr.in", "acadole.com", "learningadda.info", "satguruclassesmalout.com", "sisyaa.in", "eduskilldigital.com", "purvataiyaari.com", "examtopers.com", "supertestprep.in", "prep-classes.in", "mitramguru.in", "noet.education", "justlegaltalk.in", "testseries.agradestudy.com", "wisdomstudyadda.com", "examezee.com", "abbalearning.com", "edutrivia.co.in", "careerdemy.co.in", "smilehealthcoach.com", "onlymathematics.info", "gyanmate.com", "zoadic.com", "niceeducationalconsultant.com", "lillykidsprioritizelearningcourses.in", "edumantraacademy.com", "mariseacademy.com", "mypk.in", "manojcpa.com", "edu-astrocourses.com", "selfstudy.sigmacomputer.in", "standardinstitutions.in", "mindfeedacademy.in", "eiffeleducation.in", "sikshamitra.com", "oxfordonlineacademy.com", "apexindiaacademy.com", "photonphysics.co.in", "drishtyhealthcare.com", "nunnatech.co.in", "prep.testclaps.com", "toppers-test.com", "ambitionclass.com", "bamboonews.info", "2ieducare.2nd-inning.in", "impulseratia.in", "learnifyeduversity.com", "susmitasclasses.com", "wefaseprep.com", "teachsprint.com", "gcsalwar.online", "edusmartcareerinstitute.in", "theexampaper.com", "eduvan.in", "starmounteducation.com", "notespur.com", "nirmalashikshasevasamiti.info", "mocktest.aspirewithpriya.com", "acemycet.in", "learneasy21.in", "a2zexam.com", "apnicoachingclasses.com", "selsams.com", "rakshaedumitra.in", "jasueducare.com", "fastmaths.in", "edustunt.online", "connect2mindz.com", "tests.thecareerguruonline.com", "mayacareeracademy.com", "sciencefusion.in", "www.vidyatarang.com", "www.hkdigitalacademy.com", "www.examprepare.in", "www.blisscorporates.in", "www.tgeclasses.in", "www.ananyas.in", "learn.aptitudemantra.in", "www.prodigytech.in", "www.bheemcgpscacademy.in", "www.praisenblessedwithcakes.co.in", "primepatheducation.in", "vscommerce.in", "drsdawale.in", "academy.easyreach.in", "learn.skillsgenix.com", "axonacc.com", "mycareersetu.com", "kianclasses.in", "edu.bio90.in", "academy.sugamvidyalaya.com", "makemebrainy.com", "edu.skillrab.ae", "florawell.in", "univedu.in", "shikshasaarthi.co.in", "scienceandtechacademy.live", "edu.fairstreet.in", "darsgahislamischool.com", "tuitionhubpatna.in", "orbinovaacademy.com", "goldleafeducation.in", "learn.adheyan.com", "testproprimeacademy.in", "kineticsclasses.com", "eekalavya.com", "bundelkhandacademyniwari.com", "rawatias.com", "vyomclasses.in", "risingnagaur.in", "boutiquetrainingcentre.com", "sweps.happylifeeducation.in", "edutechminds.in", "tests.academiagroup.in", "fshlearn.com", "bankersacademy.in", "study.csmc.training", "practicemocks.com", "testseries.pinnacleinstituteofbengal.in", "literatureworld.online", "learn.prabhacomputers.in", "class.aryamavastu.com", "eleganttutorials.com", "successacademyedu.in", "inspirationeducation.in", "satrang.in", "visvaacademy.in", "mytestpad.com", "muruganedutechacademypvtltd.com", "smartonlinecoachingcenter.com", "pranaymohtaclasses.in", "vishwasgpi.in.net", "jjecedu.in", "abhimaanias.com", "test.srikrishna.ac.in", "divinetutorial.in", "mocktest.hmthunt.com", "edu.shreeclassesjodhpur.in", "mocktest.study44.com", "neeoindia.in", "vsmart.co.in", "bahulaacademy.com", "thevidyaguru.online", "sakshamacademy.in", "scholacademy.in", "pathshala1979.co.in", "excellencecoachingclasses.in", "igniteacademy.live", "provinceeducare.in.net", "physicscoach.co.in", "testseries.jeetsacademy.com", "edulearning.co.in", "realonlinetest.in", "experienceinstitute.online", "vicetec.online", "careerclasses.online", "www.examwarriors.co.in", "edu.laraibobrain.com", "uniquesolutioncoachingclasses.com", "learn.fastestgrowingeducation.com", "testseries.missioninstituteprayagraj.com", "edu.aaasthi.com", "infinityiq.in", "fusionodisha.in", "learn.oodlesin.com", "testseries.aspireexams.com", "learningaksh.com", "aaliaclasses.com", "aptitudetestprep.com", "examonline24.co.in", "dilipeducation.online", "indianexams.org", "edvines.com", "wwrmpap.com", "www.mkitbg.com", "rmpschool.online", "zcubianspro.in", "sanjaytrusteducationcenter.in.net", "vidyapro.com", "drkanthiclasses.com", "mockgpt.in", "toppersminds.com", "skclass.in", "www.zeelacademy.com", "parikshatayari.com", "risingstarsainiknavodayacoaching.com", "testseries.ramachandraacademy.com", "prep.study2win.com", "educationforum.live", "study.globaledutech.in", "ishavasyam.online", "abhyaspariksha.com", "testseries.jrstudycentre.com", "everedu.in", "atctyping.com", "www.virtueias.co.in", "eurekaclasses.co.in", "nepsc.in", "exams.medblog18.in", "www.triumphcivilservicesacademy.com", "studentsorbit.com", "quantsyug.in", "2campus.in", "www.maharshieducation.in", "mobileschool.in", "bsvidyaniketan.com", "virajcoachingcenter.in.net", "myprepxl.com", "www.educonnect.co.in", "physicsverse.in", "study.shikshaclasses.com", "www.niseclasses.com", "study.thinknthriveacademy.in", "www.g9skills.in", "msinghtestseries.com", "bethegurus.com", "arunodayaclasses.in", "aimsclasses.in.net", "tejedu.com", "competitiveguide.co.in", "firstfoundationsinstitute.online", "practicepluses.com", "vortexacademy.in", "mastery.asloob.in", "aicexam.in", "parmartutorial.in", "vedant.net.in", "www.logigateseducation.com", "edu.successrider.com", "vermacoaching.in", "lccinfotech.online", "outboxlearning.in", "ranjanacademy.in", "royalacademy24.com", "theconceptclasses.co.in", "mocktests.liitcoachingclassesdadarwest.com", "www.exampicks.com", "edupros.online", "demo-site-bd801b.edugorilla.com", "stgtestseries.edugorilla.com", "stgwhitelabeltestseries.edugorilla.com", "tayyariadda.com"]
    if (allowed_client_homepage_customisation.includes(window.location.host)) {
        $('#template_toggle_buttons').show();
    }
    function enableDisableMobileDesktopUI(website_features_status) {
        // As currently WL Admin homepage doesn't supports mobile view, so update UI accordingly.
        $('main').css('background-color', window.innerWidth < 992 ? 'rgba(151,215,247,255)' : '');
        $('#mobile_ui').css('display', window.innerWidth < 992 ? '' : 'none');
        $('#template_1 div').css('display', window.innerWidth < 992 ? 'none' : '');
        // This check has been added due to issue, in the absence of the key,the ternary operator "window.innerWidth < 992 ? 'none' : ''" causes the display property of template2 to be set to 'block'.
        if (getActiveHomepageTemplateTab() === '2') {
            $('#template_2').css('display', window.innerWidth < 992 ? 'none' : '');
        }
        $('#template_toggle_buttons div').css('display', window.innerWidth < 992 ? 'none' : '');
    }
    $('body').on('website_feature_loaded', () => {
        let website_features_status = JSON.parse(getCookie('website_features_status'));
        // Called it here to update UI when opened in mobile directly.
        enableDisableMobileDesktopUI(website_features_status);
        window.addEventListener('resize', () => {
            // Also update UI during screen resize.
            enableDisableMobileDesktopUI(website_features_status);
        });
        homepageTemplate2Utilities(4);
        let template_value = '1';
        let homepage_customization_allowed = false;
        if ('ft_allow_homepage_customization' in website_features_status) {
            let homepage_customization_data = JSON.parse(website_features_status.ft_allow_homepage_customization);
            template_value = homepage_customization_data[0];
            homepage_customization_allowed = homepage_customization_data[1];
        }
        $('#template_activation_button').data().active_template = template_value;
        $(`input[name=homepage_template_id][value=${template_value}]`).click();
        if (!homepage_customization_allowed) {
            previewTemplate2Html();
            $('#template_2_customizable_iframe').remove();
        } else {
            function createLineUI(start_node, end_node, line_text, timeout=0, end_label='') {
                setTimeout(() => {
                    const line = new LeaderLine(
                        LeaderLine.pointAnchor(start_node, {x: '50%', y: '50%'}),
                        end_node,
                        {
                            startSocket: 'bottom',
                            startPlug: 'square',
                            endPlug: 'hand',
                            dash: {animation: true},
                            dropShadow: true,
                            gradient: true,
                            startLabel: LeaderLine.pathLabel(line_text, {
                                'fontWeight': 'bold',
                                'lineOffset': 40,
                                'textShadow': 'white 0px 0px 10px'
                            }),
                            endLabel: end_label
                        }
                    );
                    // Hide the line when clicked anywhere else
                    document.addEventListener("mousedown", () => {
                        line.remove();
                    });
                }, timeout);
            }
            // iFrame and overall container needs to be resized so that scrolling doesn't happen.
            // If scrolling will happen, then line arrow UI gets broken and it wasn't getting fixed by using the re-rendering option.
            const editor_iframe_node = document.querySelector("#gjs iframe");
            window.setInterval(() => {
                editor_iframe_node.style.minHeight = editor_iframe_node.contentWindow.document.documentElement.scrollHeight + 'px';
                document.querySelector("#gjs .gjs-editor").style.minHeight = editor_iframe_node.contentWindow.document.documentElement.scrollHeight + 'px';
                document.querySelector("main div.container-fluid").style.minHeight = document.querySelector("main div.container-fluid").scrollHeight + 'px';
            }, 1000);
            let settings_title = document.querySelector("span[title='Settings']");
            // We want show helper texts, when it gets created after user has converted text to link.
            document.querySelector('[title="Link"]').addEventListener('click', function() {
                setTimeout(() => {
                    createLineUI(
                        gJeditor.getSelected().view.$el[0],
                        document.querySelector("span[title='Settings']"),
                        'You can update the link URL from Settings',
                        1000);
                        // Trigger click event on settings
                        settings_title.click();
                });
            });
            gJeditor.on('component:add', model => {
                // Component add event is also triggered when already saved element is rendered on canvas.
                // Therefore to distiguish, we only want show helper texts, when it gets created after user has dropped manually.
                if (BLOCK_DRAG_HAPPENED_BY_USER) {
                    const model_name = model.getName();
                    if (model_name === 'Container (Editable)') {
                        $("span[title='Open Style Manager']").show();
                        // As a quick hack, we have kept API based components to show after 2.5 seconds as API call can change the height of element.
                        // However this logic needs to be changed to detect after API call is complete, and height has been updated.
                        createLineUI(
                            model.getEl(),
                            document.querySelector("span[title='Open Style Manager']"),
                            'To customise UI, click on it and goto Style Manager',
                            2500,
                            'Style Manager');
                    } else if (model_name === 'Link') {
                        // Timeout has been set for 1000ms because the target icons are conditionally shown
                        // and if we enable arrow before the target element is present, then arrow UI will look broken.
                        createLineUI(
                            model.getEl(),
                            document.querySelector("span[title='Settings']"),
                            'You can update the link URL from Settings',
                            1000);
                            settings_title.click();
                    } else if (model_name === 'Map') {  // Show arrow to settings if Map is selected
                        createLineUI(
                            model.getEl(),
                            document.querySelector("span[title='Settings']"),
                            'You can update the Address from Settings',
                            1000);
                            settings_title.click();
                    } else if (model_name === 'Video') {    // Show arrow to settings if Video is selected
                        createLineUI(
                            model.getEl(),
                            document.querySelector("span[title='Settings']"),
                            'You can update the Video URL from Settings',
                            1000);
                            settings_title.click();
                    } else {
                        $("span[title='Open Style Manager']").show();
                        // Instead of doing "model_name" check of "Text", we have done using innerHTML in order to distinguish our "Text" node form the basic component
                        // We don't want to show text for our "Text" node because they are so high in quantity that UI looks very crowded.
                        if (model.attributes.type === 'text') {
                            // Timeout has been set for 1000ms because the target icons are conditionally shown
                            // and if we enable arrow before the target element is present, then arrow UI will look broken.
                            createLineUI(
                                model.getEl(),
                                document.querySelector("span[title='Open Style Manager']"),
                                'To customise UI, click on it and goto Style Manager',
                                1000,
                                'Style Manager');
                        }
                    }
                    if (['Video Courses (Editable)', 'Live Courses (Editable)', 'E-Library (Editable)'].includes(model_name)) {
                        let page_id = -1;
                        // Live Course
                        let lcco_request_ds = {
                            'action': 'get_existing_courses',
                            'page_id': page_id,
                            'get_active_only': true
                        }
                        let lcco_url = "/wl_admin/live_classes";
                        // Video Course
                        let vcco_request_ds = {
                            'action': 'get_existing_courses',
                            'page_id': page_id,
                            'get_active_only': true
                        }
                        let vcco_url = "/wl_admin/packages/video_course_packages";
                        // E-Library
                        let ebco_request_ds = {
                            'action': 'get_existing_courses',
                            'page_id': page_id,
                            'get_active_only': true
                        }
                        let ebco_url = "/wl_admin/packages/e_library_packages";
                        ['Video Courses (Editable)'].includes(model_name) ? homepageTemplate2Utilities(5, {"url":vcco_url, "request_ds":vcco_request_ds}) : '';
                        ['Live Courses (Editable)'].includes(model_name) ? homepageTemplate2Utilities(5, {"url":lcco_url, "request_ds":lcco_request_ds}) : '';
                        ['E-Library (Editable)'].includes(model_name) ? homepageTemplate2Utilities(5, {"url":ebco_url, "request_ds":ebco_request_ds}) : '';
                        // Open Modal
                        gJeditor.on('modal:open', props => {
                            $('body').css('overflow', 'hidden');
                        });
                        gJeditor.Modal.open({
                            title: `<div style="text-align: center; font-size: 18px; font-weight: 600;">Select Any 10 Course</div>`,
                            content: ` 
                                <div class="container text-center">
                                    <div id="selection_message" clas="text-white">*To update your preferences select at least one course. If no courses are chosen, then latest updated courses are visible.</div>
                                    <div id="course_card_idd" class="row text-center pt-2" style="overflow-y: auto; max-height: 500px;" data-model_name="${model_name}"></div>
                                    <button id="update_list_btn_id" type="button" class="btn my-2" style="background-color: #F53838; color: white;" onclick="homepageTemplate2Utilities(6)">Update Course List</button>
                                </div>`
                        });
                        let course_key = {
                            'Video Courses (Editable)': 'video_course_id',
                            'Live Courses (Editable)': 'live_class_course_id',
                            'E-Library (Editable)': 'ebook_id'
                        }
                        gJeditor.on('modal:close', props => {
                            $('body').css('overflow', 'auto');
                            let courses_data_ids = []
                            $('.card-select-active').each((idx, node)=>{
                                courses_data_ids.push(parseInt($(node).data().course_id));
                            });
                            // After closing modal scripts of all elements are coming so adding condtion "$('#course_card_idd').data().model_name === model_name" to take only those script which is to be updated.
                            if (courses_data_ids.length > 0 && $('#course_card_idd').data().model_name === model_name) {
                                let script_tag_old = model.getEl().querySelectorAll("script")[0];
                                let script_tag_new = document.createElement("script");
                                courses_data_ids = JSON.stringify(courses_data_ids)
                                let form_data_string = `form_data.append('${course_key[model_name]}', JSON.stringify(${courses_data_ids}));`;
                                let indexToUpdate = script_tag_old.innerHTML.indexOf('new FormData()');
                                let charArray = script_tag_old.innerHTML.split('');
                                charArray.splice(indexToUpdate + 'new FormData();'.length, 0, '\n' + form_data_string);
                                const script_text = document.createTextNode(charArray.join(''));
                                model.attributes.components.models[3].attributes.content = charArray.join('');
                                script_tag_new.appendChild(script_text);
                                script_tag_old.parentNode.replaceChild(script_tag_new, script_tag_old);
                                $('.card-select-active').each((idx, node)=>{
                                    // Removing active class to unselect all cards.
                                    $(node).removeClass('card-select-active');
                                });
                            }
                        });
                    }
                }
            });
            gJeditor.on('block:drag:start', () => {
                BLOCK_DRAG_HAPPENED_BY_USER = true;
            });
            gJeditor.on('block:drag', () => {
                // Threshold for triggering scroll down/up
                const lower_threshold = 3 * window.innerHeight / 4;
                const upper_threshold = window.innerHeight / 4;
                // Scroll down when dragging towards the bottom of the viewport
                if (event.screenY > lower_threshold) {
                    if ((new Date()).getTime() - LAST_AUTOSCROLL_TIMESTAMP > 20) {
                        window.scrollBy({ top: 35, behavior: 'instant' });
                        LAST_AUTOSCROLL_TIMESTAMP = (new Date()).getTime()
                    }
                }
                // Scroll up when dragging towards the top of the viewport
                else if (event.screenY < upper_threshold) {
                    if ((new Date()).getTime() - LAST_AUTOSCROLL_TIMESTAMP > 20) {
                        window.scrollBy({ top: -35, behavior: 'instant' });
                        LAST_AUTOSCROLL_TIMESTAMP = (new Date()).getTime()
                    }
                }
            });
            // Event listener for showing save button on updating components.
            gJeditor.on('component:update', (model) => {
                if (JSON.stringify(gJeditor.getComponents()) !== localStorage.getItem('default_json_2')) {
                    showHideSaveButton(true);
                }
    
                let get_selected_component = gJeditor.getSelected();
                if (get_selected_component) {
                    $(`[title="Settings"]`).toggle(['link', 'map', 'video'].includes(get_selected_component.attributes.type))

                    let style_manager_button = $(`.fa-paint-brush`);
                    if (get_selected_component.attributes.classes.toJSON().includes('hide_style_manager')) {
                        style_manager_button.hide();
                    } else {
                        style_manager_button.show();
                    }
                }
                localStorage.removeItem('default_json_2');
            });
            // Event for copy components
            gJeditor.on('component:clone', (model) => {
                setTimeout(() => {
                    if (model.attributes.type === 'link') {
                        $(`[title="Settings"]`).show();
                        createLineUI(
                            gJeditor.getSelected().view.$el[0].nextSibling,
                            document.querySelector("span[title='Settings']"),
                            'You can update the link URL from Settings by selecting this component',
                            1000);
                    }
                });
            })
            // Event listener for showing save button on dragging the components onto the canvas.
            gJeditor.on('block:drag:stop', () => {
                BLOCK_DRAG_HAPPENED_BY_USER = false;
                showHideSaveButton(true);
            });
            $('#template_2_non_customizable_iframe').remove();
        }
    });
}
function demoVideoList() {
    gJeditor.Modal.open({
        title: `<div style="text-align: center; font-size: 18px; font-weight: 600;">Video Tutorials For Creating Custom UI</div>`,
        content: `
            <div class="container">
                <div class="table-responsive">
                    <table class="table table-dark">
                        <tbody>
                            <tr onclick="PlayDemoVideo('Twex96TFj64')" style="cursor: pointer;">
                                <th class="align-middle pr-0 pl-1 text-center">1.</th>
                                <td class="font-weight-bold align-middle pl-0">Basic new UI customisation</td>
                                <td ><a class="btn btn-primary float-right" style="color: #ffffff;">Watch</a></td>
                            </tr>
                            <tr onclick="PlayDemoVideo('VrRLud-6VfA')" style="cursor: pointer;">
                                <th class="align-middle pr-0 pl-1 text-center">2.</th>
                                <td class="font-weight-bold align-middle pl-0">Creating your own custom page footer</td>
                                <td ><a class="btn btn-primary float-right" style="color: #ffffff;">Watch</a></td>
                            </tr>
                            <tr onclick="PlayDemoVideo('KUb2RKYz4A8')" style="cursor: pointer;">
                                <th class="align-middle pr-0 pl-1 text-center">3.</th>
                                <td class="font-weight-bold align-middle pl-0">Adding or updating image</td>
                                <td ><a class="btn btn-primary float-right" style="color: #ffffff;">Watch</a></td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>`
    });
}
function PlayDemoVideo(url_id) {
    let video_url = `https://www.youtube.com/embed/${url_id}?autoplay=0&amp;cc_lang_pref=en&amp;cc_load_policy=1&amp;controls=2&amp;rel=0&amp;hl=en&amp;enablejsapi=1&amp;origin=https%3A%2F%2Fsupport.google.com&amp;widgetid=1`;
    // Open modal with the constructed video URL
    gJeditor.Modal.open({
        title: `<div style="font-size: 18px; font-weight: 600; margin-left: 12px;"><i class="fa fa-arrow-left mr-2" title="Go To Previous Modal" onclick="demoVideoList()" style="cursor: pointer;"></i>Video Tutorial</div>`,
        content: `
            <div class="container text-center" style="min-height: 3em; background: url(/static/images/wl_admin/iphone-spinner.gif); background-position: center; background-repeat: no-repeat; min-width: 3em;">
                <iframe class="embedded-video-large" frameborder="0" allowfullscreen="" allow="accelerometer; autoplay;" title="Video title" src="${video_url}" id="widget2" style="height: 500px; width: 100%;"></iframe>
            </div>`
    });
}
function restoreDefaultTemplate () {
    if (!confirm("Are you sure you want to restore the default template?\nThis action will erase any customizations you have made.")) {
        return;
    }
    let url = '/wl_admin/customize_website/customize_web_pages?action=customize_homepage_template_2&sub_action=restore_default_template';
    $.post(url, function(resp) {
        if (resp.status) {
            homepageTemplate2Utilities(1);
            generateAlert(true, "Changes saved!");
        } else {
            generateAlert(false, "Something went wrong");
        }
    }).fail(function() {
        generateAlert(false, "Something went wrong");
    });
}

function previewTemplate2Html () {
    let iframe = document.getElementById('iframe_template2_preview');
    iframe.style.height = '100vh';
    $('#template_2_non_customizable_iframe').css('display', window.innerWidth < 992 ? 'none' : '')
    // template2 html 
    let html_preview_template2_preview_string = `<!DOCTYPE html>
        <html lang="en">
            <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <link rel="icon" href="{{ r_data['logo_favicon'] }}" />
                <title>{{ r_data['homepage_title'] }}</title>
                <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.0.2/dist/css/bootstrap.min.css" rel="stylesheet"
                    integrity="sha384-EVSTQN3/azprG1Anm3QDgpJLIm9Nao0Yz1ztcQTwFspd3yD65VohhpuuCOmLASjC" crossorigin="anonymous">
                <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap"
                    as="style" onload="this.onload=null;this.rel='stylesheet'">
                <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.0.2/dist/js/bootstrap.bundle.min.js"
                    integrity="sha384-MrcW6ZMFYlzcLA8Nl+NtUVF0sA7MsXsP1UyJoMp4YLEuNSfAP+JcXn/tWtIaxVXM"
                    crossorigin="anonymous"></script>
                <script src="https://cdnjs.cloudflare.com/ajax/libs/jquery/3.7.1/jquery.min.js"></script>
                <link href="https://fonts.googleapis.com/css2?family=Inter:wght@500;700&display=swap" rel="stylesheet">
                <script src="/static/node_modules/grapejs/grapejs.js"></script>
                <script src="/static/eg_dynamics_page/js/eg_template2_helper.js"></script>
                <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css">
                <link rel="stylesheet" href="/static/eg_dynamics_page/css/eg_template2.css">
            </head>
            <body>
                <div id="ajax_loading_base">
                    <img src="/static/images/gif/loading.gif" alt="loader_img" />
                </div>
                <div id="main"></div>
                <script src="/static/js/wl_admin/customize_website/homepage_template_2_helper.js"></script>
            </body>
        </html>`;
    // Set the srcdoc attribute of the iframe with the HTML content
    iframe.srcdoc = html_preview_template2_preview_string;
}

function initializeTemplate1() {
    function getLocalStorageByName(session_name) {
        // Function to retrieve data from local storage
        let local_storage_data = localStorage.getItem(session_name);
        if (local_storage_data) {
            return JSON.parse(local_storage_data);
        }
        return null;
    }

    removeCustomizedFooterSection();
    resetTitleDetails();
    updatePercentDropdownOptions();
    resetMastheadDetails(true);
    resetBannerDetails();
    resetSliderDetails();
    resetHeaderFooterBackgroundColor();
    $('#customize_homepage').parent().parent().parent().parent().parent().addClass('open');
    $('#customize_homepage').parent().parent().parent().addClass('open');
    $('#customize_homepage').addClass('active');
    $('[data-toggle="tooltip"]').tooltip({
        html : true
    });
    if (WHITELABEL_PRIVILEDGE_CLIENT) {
        $('#v2_slider_container, #v2_banner_container').remove();
    }
    // Check if news or current affairs are active or not
    if (getLocalStorageByName('client_features_status').ft_show_news_and_current_affairs) {
        $('#dn_ca_container').css('display', 'block');
    };
    TEMPLATE_INITIALIZATION_STATE['1'] = true;
    $('#template_1').show();
}

function removeCustomizedFooterSection() {
    if (WHITELABEL_PRIVILEDGE_CLIENT) {
        $('#footer_container').remove();
    }
}

function getActiveHomepageTemplateTab() {
    const active_template = $('input[name="homepage_template_id"]:checked').val();
    if (active_template) {
        return active_template;
    } else {
        // Control comes here when the feature is not enabled.
        return '1';
    }
}

function resetTitleDetails() {
    let url = "/wl_admin/customize_website/customize_web_pages?action=customize_homepage&sub_action=homepage_title";

    $.getJSON(url, function (json_data) {
        // Update homepage title.
        $('#homepage_title_container .homepage_name')[0].innerHTML = json_data.result.data.homepage_title;
    });
}

function sendTitleDetails() {
    let form_data = new FormData();
    form_data.append('homepage_title', $('#homepage_title_container .homepage_name').text());
    let url = "/wl_admin/customize_website/customize_web_pages?action=customize_homepage&sub_action=homepage_title";
    $.ajax({
        type: 'POST',
        url: url,
        data: form_data,
        processData: false,
        contentType: false,
        cache: false
    });
}

function resetMastheadDetails(called_on_page_load=false) {
    let url = "/wl_admin/customize_website/customize_web_pages?action=customize_homepage&sub_action=masthead";
    $.getJSON(url, function (resp) {
        let json_data = JSON.parse(resp['meta']);

        if (called_on_page_load) {
            resetMastheadDetailsV2(json_data);
        }
        // Set the dropdown saved value.
        $("#users_tests_container select[name='custom_user_count_percent_dropdown']").val(getClosestPercentFromCurrentCount(json_data.usm_cceg, resp.eg_uc));
        updateCustomUserUI(json_data.usm_so === '0', true);
        enableDisableActivationKey(json_data.show_actv_key === '1', true);
    });
}

function sendMastheadDetails () {
    let formData = new FormData();
    // ############### Add missing keys #################################################
    /*
    Below keys are directly / indirectly related with "checkbox" and are not sent to the server when checkbox is in false state.
    But as the server expects them, it needs to be sent in False default state. Those keys are discussed below:
        1. "masthead_usm_cceg" and "masthead_usm_so"
            When its choosen to "show original", required attribute is hidden from UI. Hence "masthead_usm_cceg" send in default state with value 0 and "masthead_usm_so" is send with value 1.
            This 0 carries the idea of number 0. Though it won't make any difference.
        2. "masthead_show_actv_key"
            When the checkbox is in un-checked state, explicitly the default state of "0" is passed otherwise "1" is passed.
            This "0" carries the idea of Boolean.
    */
    if ($("#users_tests_container input[name='user_count_checkbox']")[0].checked) {
        formData.append('masthead_usm_cceg', $( "#users_tests_container select[name='custom_user_count_percent_dropdown']").val());
        formData.append('masthead_usm_so', '0');
    } else {
        formData.append('masthead_usm_cceg', '0');
        formData.append('masthead_usm_so', '1');
    }
    if($("#header_container input[name='activation_key_checkbox']")[0].checked) {
        formData.append('masthead_show_actv_key', '1');
    } else {
        formData.append('masthead_show_actv_key', '0');
    }
    // Add keys expected by server but not covered in this form due to new V2 Ui changes
    formData.append('masthead_show_banner', document.getElementById('v2_masthead_checkbox').checked ? '1' : '0');
    formData.append('masthead_background_shade1', $("#v2_masthead_container").find('input[name="masthead_background_shade1"]').val().slice(1));
    formData.append('masthead_background_shade2', $("#v2_masthead_container").find('input[name="masthead_background_shade2"]').val().slice(1));
    formData.append('masthead_tagline', document.getElementById("v2_masthead_tagline").innerText);
    // ##################################################################################
    // Send data
    let url = "/wl_admin/customize_website/customize_web_pages?action=customize_homepage&sub_action=masthead";
    return $.ajax({
        type: 'POST',
        url: url,
        data: formData,
        processData: false,
        contentType: false,
        cache: false
    });
}

function resetBannerDetails() {
    let url = "/wl_admin/customize_website/customize_web_pages?action=customize_homepage&sub_action=banner";
    let card_id = "banner";
    $.getJSON(url, function (json_data) {
        // Generate Slider element
        let html = getBannerElementV2(card_id, json_data['title'], json_data['descr'], json_data['img']);
        // Update card
        $(`#v2_banner_container .v2_banner_title`).html(json_data['title']);
        $(`#v2_banner_container form`).html(html);
        $(`#${card_id} input[type='file']`).attr('accept','.jpg, .png');
        $(`#${card_id}`).parent().parent().parent().fadeIn(500);
    });
}

function sendBannerDetails() {
    let about_us_title = document.getElementById('banner_title');
    if (about_us_title) {
        // we need to add this condition because in case of 'WHITELABEL_PRIVILEDGE_CLIENT' about us section is hidden.
        let form_data = new FormData($('#v2_banner_container form')[0]);
        // Add 'banner_title' key expected by server but not covered in this form due to new V2 UI changes.
        form_data.append('banner_title', about_us_title.innerHTML)
        let url = "/wl_admin/customize_website/customize_web_pages?action=customize_homepage&sub_action=banner";
        return $.ajax({
            type: 'POST',
            url: url,
            data: form_data,
            processData: false,
            contentType: false,
            cache: false
        });
    }
}

function resetSliderDetails() {
    let url = "/wl_admin/customize_website/customize_web_pages?action=customize_homepage&sub_action=slider";
    let card_id = "slider";
    $.getJSON(url, function (json_data) {
        // Generate Slider element
        let indicator_html = "", carousel_html = "";
        $.each(json_data, function(s_idx, data) {
            const slider_ds = getSlide(s_idx, data['title'], data['descr'], data['img'], s_idx);
            carousel_html += slider_ds[0];
            indicator_html += slider_ds[1];
        });
        // Update card
        $(`#v2_slider_container form`).html(carousel_html);
        $(`#our_services_carousal .carousel-indicators`).html(indicator_html);
        $(`#${card_id} input[type='file']`).attr('accept','.jpg, .png');
        $(`#${card_id}`).parent().parent().parent().fadeIn(500);
    });
}

function sendSliderDetails() {
    let form_data = new FormData($('#v2_slider_container form')[0]);
    let url = "/wl_admin/customize_website/customize_web_pages?action=customize_homepage&sub_action=slider";
    // Send the index of sliders that are present
    let indexes_present = new Set();
    $.each($('#v2_slider_container form').serializeArray(), function(_, node) {
        indexes_present.add(parseInt(node['name'].split('_')[1]));
    });
    // Sort before sending to server
    indexes_present = Array.from(indexes_present).sort();
    form_data.append("indexes_present", JSON.stringify(indexes_present));
    // Add slider title key based on index expected by server but not covered in this form due to new V2 UI changes.
    for (let index of indexes_present) {
        form_data.append(`slider_${index}_title`, document.getElementById(`slider_${index}_title`).innerHTML);
    }
    return $.ajax({
        type: 'POST',
        url: url,
        data: form_data,
        processData: false,
        contentType: false,
        cache: false
    });
}

function getSlide(s_idx, title, descr, img, last_element) {
    let id = `slider_${last_element}`;
    let temp = getBannerElementV2(id, title, descr, img, true);
    let carousel_html = `
        <div class="carousel-item ${s_idx === 0 ? 'active': ''}">
            <div class="col-12 p-0">
                ${temp}
                <div class="form-group" style="margin-top: -15px;">
                    <button class="btn btn-sm delete_slide ml-2" style="background-color: #F53838; color: white;" id="delete_slide_${s_idx+1}" type="button" onclick="deleteSlide(this, ${s_idx});">Delete Slide</button>
                </div>
            </div>
        </div>`;
    let indicator_html = `<li data-target="#our_services_carousal" data-slide-to="${s_idx}" class="slider_indicator ${s_idx === 0 ? 'active': ''}"></li>`
    return [carousel_html, indicator_html];
}

function imageChangeHandlerButtonClick(btn_obj) {
    // When the button to change image is clicked
    $(btn_obj).fadeOut(200);
    // Check if 'img' tag's display style is block or not.
    if ($(btn_obj).parent().find('img').css('display') === 'block') {
        $(btn_obj).parent().find('img').fadeOut(200);
    } else {
        $(btn_obj).parent().find('div').fadeOut(200);
    }
    $(btn_obj).parent().find('input').fadeIn(1500);
}

function imageChangeHandlerImageFileChoosen(input_obj) {
    // When image file has been choosen locally by client
    $(input_obj).fadeOut(200);
    $(input_obj).parent().find('img').fadeIn(200);
    $(input_obj).parent().find('button').fadeIn(1500);
}

function showAddedImage(input) {
    // Show "SAVE" button in UI.
    document.getElementById('v2_ui_save_icon').style.display = '';
    let file;
    if (file = input.files[0]) {
        let reader = new FileReader();
        reader.onload = function(e) {
            let img_handle = $(input).parent().find('img');
            // If 'img' display's style is not block, then set the display to blcok.
            if ($(input).parent().find('img').css('display') !== 'block') {
                $(input).parent().find('img').css('display', 'block');
            }
            img_handle.attr('src', e.target.result);
            imageChangeHandlerImageFileChoosen(input);
        }
        reader.readAsDataURL(file);
    }
}

function deleteSlide(delete_slide_node) {
    // Show 'SAVE' button.
    document.getElementById('v2_ui_save_icon').style.display = '';
    // If only one item is present then will delete the carousel item and carousel indicators, otherwise shift to the previous one first and then delete the selected item.
    if ($('#our_services_carousal .carousel-indicators li').length > 1) {
        $(`#our_services_carousal`).carousel('prev');
        const handler = () => {
            $(delete_slide_node).parents('.carousel-item').remove();
            $('#our_services_carousal .carousel-indicators li:last-child').remove();
            // Update carousel indicators index.
            $('#our_services_carousal .carousel-indicators li').each(function(idx, node) {
                $(node).attr('data-slide-to', idx);
            });
            // Remove the event handler otherwise, it will run and delete once initialized.
            $("#our_services_carousal").off("slid.bs.carousel", handler);
        }
        $('#our_services_carousal').on('slid.bs.carousel', handler);
    } else {
        $('#our_services_carousal .carousel-item').remove();
        $('#our_services_carousal .carousel-indicators li').remove();
    }
}

function isLastSlideValid() {
    /*
    This is useful in 2 events:
        1. Before adding new slide, it helps to verify that the last slide was valid to prevent creating un-necessary slides
        2. Before submitting the form, any garbage slide should be deleted
    */
    if ($('.carousel-item:last-child').length){
        let last_title = $('#v2_slider_container .carousel-item:last-child .our_services_title').text().trim();
        let last_description = $('#v2_slider_container .carousel-item:last-child .descr textarea').val().trim();
        return last_title && last_description;
    } else {
        // Return true if the first slide
        return true
    }
}

function addSlide() {
    // Before adding, check if last slider was filled
    let s_idx = $('#v2_slider_container .carousel-item').length;
    // In case if all the slides are deleted index of last element will be 0.
    let last_element = s_idx > 0 ? parseInt($('#v2_slider_container').find('textarea')[s_idx - 1].id[7]) + 1 : 0;
    if (s_idx > 9) {
        generateAlert(false, "Max 10 slides allowed !");
    } else {
        if(isLastSlideValid()) {
            let slider_ds = getSlide(s_idx, "", "", "static/images/user_profile.png", last_element);
            $(`#v2_slider_container form`).append(slider_ds[0]); 
            $(`#our_services_carousal .carousel-indicators`).append(slider_ds[1]);
            $(`#our_services_carousal`).carousel(s_idx);
            // Initializing 'trumbowyg' library here also as it is defined in window scrolling function which will not be executed when we add slide.
            init_trumbowyg([`#slider_${s_idx}_descr`], {'viewHTML': true});
        } else {
            generateAlert(false, "Complete the last slide !");
        }
    }
    $(`#v2_slider_container form input[type='file']`).attr('accept','.jpg, .png');
}

// ####################### UTILITY FUNCTIONS ###########################################

function updatePercentDropdownOptions() {
    let html = "";
    $.each(PERCENT_DROPDOWN_VALUES, function(_, node) {
        html += `<option value=${node}>${node}&nbsp;%</option>`;
    });
    $("#users_tests_container select[name='custom_user_count_percent_dropdown']").html(html);
}

function getClosestPercentFromCurrentCount(current_count, total) {
    let curr_percent = (current_count/total)*100;
    // Get nearest % available from option list
    // This overcomes any approximation error, or when EG's constant value changes, and existing value of usm_cceg was calculated with previous one.
    let closest = PERCENT_DROPDOWN_VALUES.reduce(function(prev, curr) {
        return (Math.abs(curr - curr_percent) < Math.abs(prev - curr_percent) ? curr : prev);
    });
    return closest;
};

function sendColorDetails() {
    $(`#submit_color, #reset_color`).prop('disabled', true);
    let color_data = [
        $('input[name=header_color_palette]').val(),
        $('input[name=footer_color_palette]').val(),
        null,
        null
    ];
    if (color_data[0] === color_data[2] || color_data[1] === color_data[3]) {
        generateAlert(false, "The background color and text color cannot be same.");
        return;
    }
    // Send data
    let url = `/wl_admin/customize_website/customize_web_pages?action=customize_homepage&sub_action=background_color`;
    $.ajax({
        type: 'POST',
        url: url,
        data: JSON.stringify(color_data),
        processData: false,
        contentType: false,
        cache: false
    });
}

function resetHeaderFooterBackgroundColor() {
    let url = `/wl_admin/customize_website/customize_web_pages?action=customize_homepage&sub_action=background_color`;
    $.getJSON(url, function (resp) {
        let color_data = JSON.parse(resp.result.data);
        updateHeaderFooterUI('header', color_data[0] ? color_data[0] : '#ffffff', true);
        updateHeaderFooterUI('footer', color_data[1] ? color_data[1] : '#000000', true);
    });
}

function buttonBackClick() {
    $('#step_2').fadeOut(500, function() {
        $('#step_1').fadeIn(500);
    });
    $('#submitBtn').fadeOut(500);
    $('#buttonBack').fadeOut(500);
}

function generateAlert(status, msg, msg_delay_time = 2000) {
    $('.egAlertTop div').removeClass('alert-success');
    $('.egAlertTop div').removeClass('alert-danger');
    if (status) {
        $('.egAlertTop div').addClass('alert-success');
        $('.egAlertTop div strong').html(msg);
    } else {
        $('.egAlertTop div').addClass('alert-danger');
        $('.egAlertTop div strong').html(msg);
    }
    $(".egAlertTop").fadeIn(1000).delay(msg_delay_time).fadeOut();
}

function homepageTemplate2Utilities(mode, optional_arguments={}) {
    /*
    This functions is for all utilities of multiple homepage cusotmizations. Its different modes are documented below:
        1 - Reset template 2 changes.
        2 - Activate the current selected template on homepage.
        4 - Toggle template
    */
    if (mode === 1) {
        // Reset template 2 changes.
        let url = `/wl_admin/customize_website/customize_web_pages?action=customize_homepage_template_2&sub_action=get_template_2`;
        $.get(url, function(resp) {
            if(resp.status) {
                const data = JSON.parse(resp.result.data);
                gJeditor.setComponents(data.comps);
                gJeditor.setStyle(data.style);
                localStorage.setItem("default_json_2", JSON.stringify(data.comps));
            }
            else {
                generateAlert(false, resp.msg);
            }
        }).fail(function() {
            generateAlert(false, "Something went wrong");
        });
        TEMPLATE_INITIALIZATION_STATE['2'] = true;
    } else if (mode === 2) {
        // Activate the current selected template on homepage.
        let template = $('.btn-group-toggle .active input').val();
        let url = `/wl_admin/customize_website/customize_web_pages?action=activate_homepage_template&activated_template=${template}`;
        $.post(url, function(resp) {
            if(resp.status) {
                document.cookie = `website_features_status=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT; domain=${window.location.hostname};`;
                $('#template_activation_button').data().active_template = $('#template_activation_button').data().active_template === '2' ? '1' : '2';
                $('#template_activation_button').html(`<i class="fa fa-check-circle"></i> Template ${$('#template_activation_button').data().active_template} Active On Homepage`).addClass('btn-success').removeClass('btn-warning').css('pointer-events', 'none');
                generateAlert(true, `Successfully Activated Template ${template}`);
            }
            else {
                generateAlert(false, "Something went wrong, try again later!");
            }
        }).fail(function() {
            generateAlert(false, "Something went wrong");
        });
    } else if (mode === 4) {
        // Toggle template
        const template = getActiveHomepageTemplateTab();
        // Adjusts the minimum height of the container fluid to match the current template's height. This prevents additional space in other templates caused by setting the container fluid's minimum height to a value greater than the current template's height.
        document.querySelector("main div.container-fluid").style.minHeight = document.querySelector(`#template_${template}`).style.height;
        if (template === '1') {
            // Initialize template 1 if not already initialized
            if (!TEMPLATE_INITIALIZATION_STATE['1']) {
                initializeTemplate1();
            }
            // Re-enable template 1 tooltips
            resetMastheadDetails(true);
            // Do rest of the changes
            $('#template_1').show();
            $('#template_2').hide();
        } else {
            // Initialize template 2 if not already initialized
            if (!TEMPLATE_INITIALIZATION_STATE['2']) {
                homepageTemplate2Utilities(1);
            }
            // Disable template 1 tooltips
            $(".masthed_backgrounnd_color_capture input").tooltip('hide');
            // Do rest of the changes
            if (window.innerWidth > 992) {
                $('#template_2').show();
            }
            $('#template_1').hide();
        }
        getContactInfo(template === '2');   // Get contact info for the alert message
        let activated_template = $('#template_activation_button').data().active_template;
        if(template === activated_template) {
            $('#template_activation_button').html(`<i class="fa fa-check-circle"></i> Template ${template} Active On Homepage`).addClass('btn-success').removeClass('btn-warning').css('pointer-events', 'none');
        } else {
            $('#template_activation_button').html(`<i class="fa fa fa-floppy-o"></i> Activate Template ${template} On Homepage`).addClass('btn-warning').removeClass('btn-success').css('pointer-events', 'auto');
        }
    } else if (mode === 5) {
        // Getting the cards of courses.
        $.post(optional_arguments.url, optional_arguments.request_ds, function (resp) {
            if (resp.status) {
                let html_card_string = '';
                let course_data = resp.result.data.courses_data;
                for (let idx = 0; idx < course_data.length; idx++) {
                    html_card_string += `
                            <div class="col-3">
                            <div class="card card-select" style="height: 135px; cursor: pointer;" onclick="selectCard(this)" data-course_id=${course_data[idx][0]}>
                                <img src="${course_data[idx][9]}" style="height: 90px" />
                                <div class="card-section di-flex align-items-center">
                                    <div style="color: #282828; font-family: 'Poppins'; font-size: 16px; font-weight: 600; padding: 2px 5px; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; text-overflow: ellipsis;" title="${course_data[idx][1]}">${course_data[idx][1]}</div>
                                </div>
                            </div>
                        </div>`
                }
                document.getElementById('course_card_idd').innerHTML = html_card_string;
            }
        });
    } else if (mode === 6) {
        // Update the courses data as per top 10 selected courses data.
        let courses_data_ids = [];
        $('.card-select-active').each((idx, node)=>{courses_data_ids.push($(node).data().course_id)});
        if (courses_data_ids.length <= 0) {
            $('#selection_message').css('color', 'red');
            setTimeout(() => {
                $('#selection_message').css('color', 'white')
            }, 2000);
            return;
        }
        gJeditor.Modal.close();
    } else if (mode === 7) {
        // Hiding toolbar that is not hiding on clearing the complete content.
        gJeditor.selectRemove(gJeditor.getSelected());
        gJeditor.setComponents([]);
        showHideSaveButton(true);
    }
}

function selectCard(node) {
    if ($('.card-select-active').length >= 10 && !$(node).hasClass('card-select-active')){
        generateAlert(false, "You can select only maximum of 10 courses.");
        return;
    }
    $(node).toggleClass('card-select-active');
    $('#update_list_btn_id').text(`Update Course List (${$('.card-select-active').length})`)
}

$(window).on('scroll',function() { 
    function isInViewPort(el) {
        let scroll = window.scrollY || window.pageYOffset;
        let boundsTop = el.getBoundingClientRect().top + scroll;
        let viewport = {
            top: scroll,
            bottom: scroll + window.innerHeight,
        };
        let bounds = {
            top: boundsTop,
            bottom: boundsTop + el.clientHeight,
        };
        return (bounds.bottom >= viewport.top && bounds.bottom <= viewport.bottom ) || ( bounds.top <= viewport.bottom && bounds.top >= viewport.top);
    }

    $('.description_data').each(function(_, val) {
        if (isInViewPort(val)) {
            // initialize textarea with trumbowyg if it is in viewport and not already initialized
            init_trumbowyg([`#${val.id}`], {'viewHTML': true});
        }
    });
});

function previewMastheadColorV2() {
    // Set the background color of master head tagline container.
    $("#v2_masthead_container > .col-12")
    .css('background', `linear-gradient(${$("#v2_masthead_container").find('input[name="masthead_background_shade1"]').val()}, ${$("#v2_masthead_container").find('input[name="masthead_background_shade2"]').val()})`)
    .css('background-clip', 'content-box');
}

function enableDisableMastheadBannerDetailsV2(checkbox_node, called_from_reset_flow=false) {
    /*
    Changes needed as per state of checkbox:
        1. Update masthead UI opacity and click functionality to give it a disabled/enabled feel.
        2. Add/Remove tooltip on container to show why click are not working it and how to enable.
    */
    let opacity;
    if (!checkbox_node.checked) {
        opacity = 0.65;
        // Disable click on master head tagline container.
        $("#v2_masthead_container")[0].style.pointerEvents = "none";
        // Update the checkbox tooltip message.
        $(checkbox_node).parent().attr('data-original-title', " Click to add left element in homepage ");
        // Hide color picker.
        $('#v2_masthead_container .masthed_backgrounnd_color_capture').hide();
    } else {
        opacity = 1;
        // Enable click on master head tagline container.
        $("#v2_masthead_container")[0].style.pointerEvents = "auto";
        // Update the checkbox tooltip message.
        $(checkbox_node).parent().attr('data-original-title', " Click to remove left element in homepage ");
        // Show color picker.
        $('#v2_masthead_container .masthed_backgrounnd_color_capture').show();
    }
    $("#v2_masthead_container").css({"opacity": opacity});
    // To "hide" & "show" everytime when control hasn't come from reset flow so that updated text reflects in tooltip
    if (!called_from_reset_flow) {
        $(checkbox_node).parent().tooltip('hide').tooltip('show');
    }
}

function resetMastheadDetailsV2(json_data) {
    // Update masthead checkbox and its associated functionalities
    document.getElementById('v2_masthead_checkbox').checked = json_data.show_banner === '1';
    enableDisableMastheadBannerDetailsV2(document.getElementById('v2_masthead_checkbox'), true);
    // Tagline & Background changes
    document.getElementById('v2_masthead_tagline').innerText = json_data.tagline !== undefined ? json_data.tagline : `SAVE YOUR STUDY TIME UPTO 40%`;
    $("#v2_masthead_container").find('input[name="masthead_background_shade1"]').val(`#${json_data.background[0]}`);
    $("#v2_masthead_container").find('input[name="masthead_background_shade2"]').val(`#${json_data.background[1]}`);
    previewMastheadColorV2();
    $(".masthed_backgrounnd_color_capture").css({'opacity': 1});
}

function getBannerElementV2(id, title, descr, img, is_slider_case=false) {
    let title_html = '';
    // In slider case, we need editable title inside card, so updating and appending the title html accordingly.
    if (is_slider_case) {
        title_html = `<div class="our_services_title" id="${id}_title" contenteditable>${title}</div>`
    } else {
        title_html = `<div>
            <div class="v2_banner_title" id="${id}_title" contenteditable>${title}</div>
        </div>`;
    }
    let html = `
    ${!is_slider_case ? title_html : ''}
    <div class="card" style="padding: 9px;">
        <div class="form-group row mb-0">
            <div class="col-md-7 descr">
                ${is_slider_case ? title_html : ''}
                <textarea class="form-control description_data" name="${id}_descr" id="${id}_descr" required>${descr}</textarea>
            </div>
            <div class="col-md-5 text-center align-self-center" style="position: relative;">
                <div class="d-flex">
                    <!-- To show old existing file, or locally selected file yet to be uploaded -->
                    ${img === 'static/images/user_profile.png' ? '<div class="blank_img" style="width: 100%; background-color: #6c757d; height: 376px;"></div>' : ''}
                    <img class="img-responsive" style="max-width: 100%; max-height: 376px; margin: auto; display: ${img === 'static/images/user_profile.png' ? 'none' : 'block'}" src="${img}"/>
                    &nbsp;&nbsp;
                    <button class="btn btn-sm btn-warning v2_banner_change_image_btn" type="button" onclick="imageChangeHandlerButtonClick(this);">Click to change image</button>
                    <!-- For new file -->
                    <input type="file" name="${id}_img" id="${id}_img" style="display: none; margin: auto; width: 200px;" onchange="showAddedImage(this);">
                </div>
            </div>
            <!-- Old file -->
            <input class="form-control" type="text" name="${id}_img" id="${id}_img" value="${img}" style="display: none">
        </div>
    </div>
    `;
    return html;
}

function updateHeaderFooterUI(element, color, called_from_reset_flow = false) {
    $(`#${element}_container`).css('background-color', color);
    $(`#${element}_container .activation_key`).css({'color': color, 'filter': 'invert(0.8)'});
    $(`input[name=${element}_color_palette]`).val(color);
    // Show 'SAVE' button.
    if (!called_from_reset_flow) {
        showHideSaveButton(true);
    }
}

function updateCustomUserUI(is_checked, called_from_reset_flow = false) {
    // Enable/Disable check on checkbox.
    $("#users_tests_container input[name='user_count_checkbox']").attr('checked', is_checked ? true : false);
    // Hide/Show user count shimmer.
    $("#users_tests_container .user_count_shimmer").css('display', is_checked ? 'none' : '');
    // Hide/Show select dropdown.
    $("#users_tests_container select[name='custom_user_count_percent_dropdown']").css('display', is_checked ? '' : 'none');
    // Update tooltip message
    $("#users_tests_container input[name='user_count_checkbox']").parent().attr('data-original-title', is_checked ? "Click to enable original count on homepage" : "Click to enter % of custom user's count");
    // To "hide" & "show" everytime when control hasn't come from reset flow so that updated text reflects in tooltip.
    if (!called_from_reset_flow) {
        $("#users_tests_container input[name='user_count_checkbox']").parent().tooltip('hide').tooltip('show');
    }
}

function enableDisableActivationKey(is_checked, called_from_reset_flow = false) {
    // UI and tooltip text update.
    $("#header_container input[name='activation_key_checkbox']").prop('checked', is_checked ? true : false);
    $("#header_container .activation_key").css('opacity', is_checked ? '1' : '0.5');
    $("#header_container input[name='activation_key_checkbox']").attr('data-original-title', is_checked ? 'Click to hide "Activation Key"' : 'Click to show "Activation Key"');
    // To "hide" & "show" everytime when control hasn't come from reset flow so that updated text reflects in tooltip.
    if (!called_from_reset_flow) {
        $("#header_container input[name='activation_key_checkbox']").tooltip('hide').tooltip('show');
    }
}

function showHideSaveButton(show) {
    // Show - Hide save button
    $('#v2_ui_save_icon').css({'display': show ? '' : 'none'});
    /*
    When save button is getting shown we need to disable the input which allows changing the template and
    also enable a helpful tooltip to express why its disabled. And we do the reverse when its not getting shown.
    */
    if (show) {
        $('input[name="homepage_template_id"]:not(:checked)').parent().attr('disabled', 'disabled').tooltip();
    } else {
        $('input[name="homepage_template_id"]:not(:checked)').parent().removeAttr('disabled').tooltip('disable');
    }
}

function saveHomePageDetails() {
    let v2_ui_save_icon = document.getElementById('v2_ui_save_icon');

    if (getActiveHomepageTemplateTab() === '1') {
        // Ensure that the last slide of 'Our Services' is valid before doing api calls.
        if (!isLastSlideValid()) {
            generateAlert(false, 'Last slide title or description is empty. Either remove it or fill completely to save the changes.', 5000);
            return;
        }
        if ($('#banner_img').val() !== '' && $('#banner_descr').val() === '') {
            generateAlert(false, 'About us description is empty. Fill it to save the changes.', 5000);
            return;
        }
        // Disabling "SAVE" button during API call.
        v2_ui_save_icon.disabled = true;
        Pace.track(function () {
            $.when(sendMastheadDetails(), sendBannerDetails(), sendSliderDetails(), sendColorDetails(), sendTitleDetails())
            .done(() => {
                    // Hiding "SAVE" button after changes are saved.
                    showHideSaveButton(false);
                    // Setting 'disabled' to false here ensures that when we edit again after saving, the button will be enabled.
                    v2_ui_save_icon.disabled = false;
                    activeTemplate() === '1' ? generateAlert(true, "Changes saved!") : generateAlert(true, "Changes saved! These changes will not be reflected on homepage until 'Template 1' is not activated.", 5000);
            })
            .fail(() => {
                generateAlert(false, "Something went wrong");
            });
        });
    } else {
        // Disabling "SAVE" button during API call.
        v2_ui_save_icon.disabled = true;

        let data = {
            comps: gJeditor.getComponents(),
            style: gJeditor.getCss()
        }

        Pace.track(function () {
            let url = `/wl_admin/customize_website/customize_web_pages?action=customize_homepage_template_2&sub_action=submit_template_2`;
            $.post(url, JSON.stringify(data), function(resp) {
                if(resp.status) {
                    showHideSaveButton(false);
                    // Setting 'disabled' to false here ensures that when we edit again after saving, the button will be enabled.
                    v2_ui_save_icon.disabled = false;
                    activeTemplate() === '2' ? generateAlert(true, "Changes saved!") : generateAlert(true, "Changes saved! These changes will not be reflected on homepage until 'Template 2' is not activated.", 5000);
                }
                else {
                    generateAlert(false, "Something went wrong, try again later!");
                }
            }).fail(function() {
                generateAlert(false, "Something went wrong");
            });
        });
    }
}

function getContactInfo(template_2_active = false) {  // Get contact info for the alert and show it in the alert if template 2 is active and homepage customization is allowed.
    let website_features_status = JSON.parse(getCookie('website_features_status'));
    if (website_features_status && 'ft_allow_homepage_customization' in website_features_status) {
        let homepage_customization_allowed = JSON.parse(website_features_status.ft_allow_homepage_customization)[1];
        if (!homepage_customization_allowed && template_2_active) {
            let url = `/wl_admin/customize_website/customize_web_pages?action=customize_homepage_template_2&sub_action=get_contact_info_for_enabling_feature`;
            $.get(url, (response) => {
                let [data, href] = [{}, ''];
                if (response.status) {
                    data = response.result.data;
                    if (data.contact_info && data.contact_info.includes('@')) {    // If contact info is not present, then default contact info is shown
                        href = `mailto:${data.contact_info}`
                    }
                } else {
                    data.contact_info = '+918303174768';
                    href = `https://wa.me/${data.contact_info}`;
                }
                let contact_info_for_span = `${data.user_name ? `, ${data.user_name},` : ''} at <a href=${href} target="_blank">${data.contact_info}</a>`;
                $('#teaser_modal div.modal-body span.contact_info').html(contact_info_for_span);
                $('#id_encourage_buying_homepage_cutomization_alert').fadeIn(); // Show the alert
            }).fail(() => {
                generateAlert(false, "Something went wrong");
            });
        } else {
            $('#id_encourage_buying_homepage_cutomization_alert').fadeOut();    // Hide the alert
        }
    }
}

//  Event listeners with all editable items associated with new flow of customizing homepage UI so that "SAVE" button can be shown automatically.

for (let v2_ui_node of document.getElementById('v2_masthead_container').getElementsByTagName("input")) {
    v2_ui_node.addEventListener('input', function() {
        showHideSaveButton(true);
    });
}
document.getElementById('v2_masthead_tagline').addEventListener('input', function() {
    showHideSaveButton(true);
});
document.getElementById('v2_banner_container').addEventListener('input', function() {
    showHideSaveButton(true);
});
document.getElementById('v2_slider_container').addEventListener('input', function() {
    showHideSaveButton(true);
});
document.getElementById('header_container').addEventListener('input', function() {
    showHideSaveButton(true);
});
document.getElementById('homepage_title_container').addEventListener('input', function() {
    showHideSaveButton(true);
});
document.getElementById('users_tests_container').addEventListener('input', function() {
    showHideSaveButton(true);
});

// Event listener for cleaning the content for pasting.
$(gJeditor.Canvas.getBody()).on("paste", '[contenteditable="true"]', function(e) {
    e.preventDefault();
    let text = e.originalEvent.clipboardData.getData('text');
    e.target.ownerDocument.execCommand("insertText", false, text);
});
// ############################################################################################