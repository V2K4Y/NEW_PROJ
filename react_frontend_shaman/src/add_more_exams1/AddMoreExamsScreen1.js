import { Component, createRef } from 'react';
import './AddMoreExamsScreen1.css';
import $ from 'jquery';
import { Card, Modal } from 'react-bootstrap';
import { egAPICall, BASE_URL, getCourseOrExamKeyword } from '../Constant';
import { RiCheckboxCircleFill } from "react-icons/ri";
import { HiSearch } from "react-icons/hi";
import AddMoreExamsScreen2 from '../add_more_exams2/AddMoreExamsScreen2';
import SearchExams from '../search_exams/SearchExams';
import CardImages from '../general_components/CardImage';
import MdArrowBackIosNew from '../general_components/EGBackArrow';

export class AddMoreExamsScreen1 extends Component {
    constructor(props) {
        super(props)

        this.last_selected_popular_card_index = null;
        this.state = {
            all_exams_data: [],
            popular_exams_data: [],
            show_modal: false,
            show_search_component: false
        }
        this.add_more_exam_page2_ref = createRef();
    }

    openAddMoreExamsPage2(l0_name, l1_data_get_url) {
        this.add_more_exam_page2_ref.current.toggleModal(l0_name, l1_data_get_url);
    }

    toggleModal() {
        this.setState({ show_modal: !this.state.show_modal }, () => {
            if (this.state.show_modal) {
                let url = "/api/v2/live_stats?p=homepage_popular_exams";
                let callback = (eg_this, resp) => {
                    // Parsing trending_l2s if response is true and 'trending_l2s' key is available.
                    const trending_l2s = resp.status && resp.result.data.trending_l2s ? JSON.parse(resp.result.data.trending_l2s) : [];
                    if (resp.status && trending_l2s.length !== 0) {
                        eg_this.setState({
                            popular_exams_data: trending_l2s,
                        });
                    } else {
                        /*
                        When the response status is false, it implies that the popular exam could have been disabled. And if tredning_l2s length is 0 then it implies that no popular exam is available. Hence we trigger opening "All Exams" tab.
                        Also we are explicitly setting "popular_exams_data" to empty array knowing that the original default was empty array, because when the toggling of feature from server happens
                        after the the componenet has been loaded, then it will not become empty array automatically as React will continue to carry last updated value.
                        */
                        eg_this.setState({
                            popular_exams_data: [],
                        });
                        this.togglePopularAllExamTab(false);
                    }
                }
                egAPICall(url, callback, this, {}, null, true, true, 3)
                url = "/api/v1/ecatalog/L0";
                callback = (eg_this, resp) => {
                    eg_this.setState({
                        all_exams_data: resp.result.data.L0
                    })
                }
                egAPICall(url, callback, this, {}, null, true, true, 3);
            }
        });
    }

    togglePopularAllExamTab = (is_popular_exam_tab) => {
        if (is_popular_exam_tab) {
            $('.show_all_exam_category').css('display', 'none');        // Hide the tab for all exams
            $('.show_popular_exams').css('display', 'block');           // Show the tab for popular exams
            $('.all_exam_category_button').css('display', 'none');      // Hide the bottom button relevant to all exam tab
            // Update the text of bottom button and make it visible. Text needs to be set as it changes with selection.
            $('#select_exam').text(`${this.props.translate('courses.add_more_exams.select_button.select')} ${this.props.translate(`courses.course_or_exam_keyword.${getCourseOrExamKeyword(false, false, true)}`)}`).css({ "background-color": "#fff", "color": "black", "border": "1px solid black", "display": "block" });
            // Add decoration on selected tab and remove from unselected
            $('.show_popular_exams_heading').addClass('heading_active');
            $('.show_all_exam_category_heading').removeClass('heading_active');
            // Remove all the card-ticks to reset the state
            $('.card_tick').css('opacity', '0');
        } else {
            $('.show_all_exam_category').css('display', 'block');       // Show the tab for all exams
            $('.show_popular_exams').css('display', 'none');            // Hide the tab for popular exams
            $('.all_exam_category_button').css('display', 'flex');     // Show the bottom button relevant to all exam tab
            $('#select_exam').css('display', 'none');                   // Hide the button for popular exams
            // Add decoration on selected tab and remove from unselected
            $('.show_all_exam_category_heading').addClass('heading_active');
            $('.show_popular_exams_heading').removeClass('heading_active');
        }
    }

    toggleL2PopularExams = (card_idx) => {
        // Undo previous card selection
        if (this.last_selected_popular_card_index !== null) {
            $(`#card_${this.last_selected_popular_card_index}`).css('transform', 'scale(1)');
            $(`#card_tick_${this.last_selected_popular_card_index}`).css('opacity', '0');
        }
        // Update current card
        $(`#card_${card_idx}`).css('transform', 'scale(1.05)');
        $(`#card_tick_${card_idx}`).css('opacity', '1');
        $('#select_exam').text($(`#choose_popular_cards_exam_name${card_idx}`).text()).prepend(`${this.props.translate('courses.add_more_exams.select_button.after_selection')} `).css({ "background-color": "rgb(228, 29, 29)", "color": "white", "border": "none", "font-weight": "600" })
        // Update variable state
        this.last_selected_popular_card_index = card_idx;
    };
   
    openL2PageCommonScreen1Screen2(l2_id, l2_name) {
        if (this.props.user_data.email !== null) {
            // Update user's COI by sending the selection data to server only if user is logged in
            let opt_req_parameters = {
                data: JSON.stringify({ 'coi': l2_id }),
                method: 'POST'
            }
            let url = '/api/v2/get_update_coi?action=append_coi';
            egAPICall(url, null, null, opt_req_parameters);
        }
        // Open L2 page by passing the selected data, close the current modal and also close the COI modal if it was opened.
        // Normally COI modal will not be opened for cases, when app is opened for the first time, which is why we conditionally check as well.
        this.props.toggleL2Modal(l2_id, l2_name);
        this.toggleModal();
        if (this.props.toggleCoiModal) {
            this.props.toggleCoiModal();
        }
    }

    async openL2Page() {
        // Get selected L2 name and ID
        let l2_id = parseInt(this.state.popular_exams_data[this.last_selected_popular_card_index].url.split('/')[2]);
        let l2_name = this.state.popular_exams_data[this.last_selected_popular_card_index].name;
        // Reset mweb page state if opened from URL else unable to open L2 as component is not get mounted in that case.
        if (this.props.mweb_page && this.props.resetMwebPageState) this.props.resetMwebPageState();
        // Open the L2 page
        this.openL2PageCommonScreen1Screen2(l2_id, l2_name);
    }

    showHideSearchModal(is_show_search_component) {
        // To show or hide the search modal.
        this.setState({ show_search_component: is_show_search_component });
    }

    componentDidMount() {
        if (this.props.mweb_page) {
            // Get path from current browser URL
            const path = window.location.pathname;
            // e.g. "/exams/defence-police/517"
            const match = path.match(/\/exams\/([^/]+)\/(\d+)$/);

            if (match) {
                const slug = match[1];
                const id = match[2];
                // Convert slug → Title Case
                const name = slug
                    .split("-")
                    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
                    .join(" ");

                this.openAddMoreExamsPage2(name, `/api/v1/ecatalog/L1/${id}`);
            }
        }
    }

    render() {
        return (
            <div className="row">
                <div className="col-12">
                    <Modal show={this.state.show_modal} fullscreen={true}>
                        <Modal.Header className="add_more_exams_modal_header" onHide={() => this.toggleModal()}>
                            <div>
                                {this.props.show_back_arrow ? <MdArrowBackIosNew onClick={() => this.toggleModal()}></MdArrowBackIosNew> : null }
                                <span>{this.props.translate('courses.add_more_exams.header')} {this.props.translate(`courses.course_or_exam_keyword.${getCourseOrExamKeyword(true)}`)}</span>
                            </div>
                            <HiSearch style={{ width: '25px', height: '25px' }} onClick={() => this.showHideSearchModal(true)}/>
                        </Modal.Header>
                        <Modal.Body>
                            <div className="text-center">
                                <div className={`row ${this.state.popular_exams_data.length ?  '' : 'd-none'}`}>
                                    <div className="col-6 mb-3 p-0 show_popular_exams_heading heading_active" onClick={() => this.togglePopularAllExamTab(true)}>{this.props.translate('courses.add_more_exams.course_options.popular')} {this.props.translate(`courses.course_or_exam_keyword.${getCourseOrExamKeyword(false, true)}`)}</div>
                                    <div className="col-6 mb-3 p-0 show_all_exam_category_heading" onClick={() => this.togglePopularAllExamTab(false)}>{this.props.translate('courses.add_more_exams.course_options.all')} {this.props.translate(`courses.course_or_exam_keyword.${getCourseOrExamKeyword()}`)} {this.props.translate('courses.add_more_exams.course_options.category')}</div>
                                    <div className="choose_exams_nav_bottom_line mb-3"></div>
                                </div>
                                <div className="show_popular_exams" style={{ display: "block" }}>
                                    <div className="row modal_margin_bottom">
                                        {this.state.popular_exams_data.map((data, idx) => {
                                            return (
                                                <div className="col-4 col-md-3 col-sm-3 d-flex align-items-stretch" key={`popular_exams${idx}`} style={{ padding: '0px 10px'}}>
                                                    <Card className="w-100 choose_popular_exam_cards" onClick={() => this.toggleL2PopularExams(idx)}>
                                                        <RiCheckboxCircleFill id={`card_tick_${idx}`} className="card_tick" style={{ opacity: "0" }}></RiCheckboxCircleFill>
                                                        <div className="choose_exam_cards_content">
                                                            <div className="exam_cards_img_container">
                                                                <CardImages image_src={`${BASE_URL}${data.image}`} />
                                                            </div>
                                                            <div className="choose_popular_cards_exam_name" id={`choose_popular_cards_exam_name${idx}`}>{data.name}</div>
                                                        </div>
                                                    </Card>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                                <div className="show_all_exam_category" style={{ display: "none" }}>
                                    <div className="row modal_margin_bottom">
                                        {this.state.all_exams_data.map((data, idx) => {
                                            return (
                                                <div className="col-4 col-md-3 col-sm-3" key={`all_exams${idx}`} style={{ padding: '0px 10px'}}>
                                                    <Card className="w-100 choose_popular_exam_cards" onClick={() => this.openAddMoreExamsPage2(data.name, data.url)}>
                                                        <div className="choose_exam_cards_content" >
                                                            <div className="exam_cards_img_container">
                                                                <CardImages image_src={`${BASE_URL}${data.image_url}`} />
                                                            </div>
                                                            <div className="choose_popular_cards_exam_name">{data.name}</div>
                                                        </div>
                                                    </Card>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        </Modal.Body>
                        <div className="d-flex justify-content-center add_more_exams_button_bottom_nav" >
                            <button className="add_more_examsl0_button" onClick={() => this.openL2Page()} id="select_exam" style={{ display: "block" }} >{this.props.translate('courses.add_more_exams.select_button.before_selection')} {this.props.translate(`courses.course_or_exam_keyword.${getCourseOrExamKeyword(false, false, true)}`)}</button>
                        </div>
                        <div className="justify-content-center add_more_exams_button_bottom_nav all_exam_category_button" style={{ display: "none" }}>
                            <button className="d-block add_more_examsl0_button" >{this.props.translate('courses.add_more_exams.select_button.select')} {this.props.translate(`courses.course_or_exam_keyword.${getCourseOrExamKeyword(false, false, true)}`)} {this.props.translate('courses.add_more_exams.course_options.category')}</button>
                        </div>
                    </Modal>
                    <AddMoreExamsScreen2 translate={this.props.translate} app_language={this.props.app_language} ref={this.add_more_exam_page2_ref} openL2PageCommonScreen1Screen2={(l2_id, l2_name) => { this.openL2PageCommonScreen1Screen2(l2_id, l2_name) }}></AddMoreExamsScreen2>
                    {this.state.show_search_component
                        ? <SearchExams translate={this.props.translate} showHideSearchModal={(is_show_search_component) => this.showHideSearchModal(is_show_search_component)} openL2PageCommonScreen1Screen2={(l2_id, l2_name) => { this.openL2PageCommonScreen1Screen2(l2_id, l2_name) }}/>
                        : null
                    }
                </div>
            </div>
        )
    }
}

export default AddMoreExamsScreen1