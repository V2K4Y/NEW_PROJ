import { Component, createRef } from 'react';
import './AddMoreExamsScreen1.css';
import $ from 'jquery';
import { Card, Modal } from 'react-bootstrap';
import { egAPICall, BASE_URL } from '../Constant';
import { Loader } from '../general_components/loader/Loader';
import { RiCheckboxCircleFill } from "react-icons/ri";
import AddMoreExamsScreen2 from '../add_more_exams2/AddMoreExamsScreen2';
import L2Page from '../l2_page/L2Page';

export class AddMoreExamsScreen1 extends Component {
    constructor(props) {
        super(props)

        this.last_selected_popular_card_index = null;
        this.state = {
            all_exams_data: [],
            popular_exams_data: [],
            showModal: false,
            api_call_data_loading: false
        }
        this.add_more_exam_page2_ref = createRef();
        this.ref_l2_page = createRef();
    }

    openAddMoreExamsPage2(l1_name, l1_data_url, l2_data_url) {
        this.add_more_exam_page2_ref.current.toggleModal(l1_name, l1_data_url, l2_data_url);
    }

    toggleModal() {
        this.setState({ showModal: !this.state.showModal }, () => {
            if (this.state.showModal) {
                this.setState({ api_call_data_loading: true });
                let url = "/api/v2/live_stats?p=homepage_popular_exams";
                let callback = (eg_this, resp) => {
                    eg_this.setState({
                        popular_exams_data: JSON.parse(resp.result.data.trending_l2s),
                    })
                }
                egAPICall(url, callback, this)
                url = "/api/v1/ecatalog/L0";
                callback = (eg_this, resp) => {
                    eg_this.setState({
                        all_exams_data: resp.result.data.L0,
                        api_call_data_loading: false
                    })
                }
                egAPICall(url, callback, this);
            }
        });
    }

    togglePopularAllExamSelection = (is_popular_exam_tab) => {
        if (is_popular_exam_tab) {
            $('.show_all_exam_category').css('display', 'none');        // Hide the tab for all exams
            $('.show_popular_exams').css('display', 'block');           // Show the tab for popular exams
            $('.all_exam_category_button').css('display', 'none');      // Hide the bottom button relevant to all exam tab
            // Update the text of bottom button and make it visible. Text needs to be set as it changes with selection.
            $('#select_exam').text('Select an exam').css({ "background-color": "#fff", "color": "black", "border": "1px solid black", "display": "block"});
            // Add decoration on selected tab and remove from unselected
            $('.show_popular_exams_heading').addClass('heading_active');
            $('.show_all_exam_category_heading').removeClass('heading_active');
            // Remove all the card-ticks to reset the state
            $('.card_tick').css('opacity', '0');
        } else {
            $('.show_all_exam_category').css('display', 'block');       // Show the tab for all exams
            $('.show_popular_exams').css('display', 'none');            // Hide the tab for popular exams
            $('.all_exam_category_button').css('display', 'block');     // Show the bottom button relevant to all exam tab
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
        $('#select_exam').text($(`#choose_popular_cards_exam_name${card_idx}`).text()).css({ "background-color": "rgb(228, 29, 29)", "color": "white", "border": "none" })
        // Update variable state
        this.last_selected_popular_card_index = card_idx;
    };

    async openl2page() {
        // Get seelected L2 name and ID
        let l2_id = parseInt(this.state.popular_exams_data[this.last_selected_popular_card_index].url.split('/')[2]);
        let l2_name = this.state.popular_exams_data[this.last_selected_popular_card_index].name;
        // Update user's COI by sending the selection data to server
        let opt_req_parameters = {
            data: JSON.stringify({'coi': l2_id}),
            method: 'POST'
        }
        let url = '/api/v2/get_update_coi?action=append_coi';
        await egAPICall(url, null, null, opt_req_parameters);
        // Open L2 page by passing the selection data
        this.ref_l2_page.current.toggleModal(l2_id, l2_name);
    }

    render() {
        return (
            <div className="row">
                {this.state.api_call_data_loading ? <Loader /> : null}
                <div className="col-12">
                    <Modal show={this.state.showModal} fullscreen={true} onHide={() => this.toggleModal}>
                        {
                            this.props.hide_cross_from_header
                                ? <Modal.Header className="add_more_exams_modal_header" onHide={() => this.toggleModal()}>Choose your exam</Modal.Header>
                                : <Modal.Header closeButton className="add_more_exams_modal_header" onHide={() => this.toggleModal()}>Choose your exam</Modal.Header>
                        }
                        <Modal.Body>
                            <div className="text-center">
                                <div className="row">
                                    <div className="col-6 mb-3 show_popular_exams_heading heading_active" onClick={() => this.togglePopularAllExamSelection(true)}>Popular exams</div>
                                    <div className="col-6 mb-3 show_all_exam_category_heading" onClick={() => this.togglePopularAllExamSelection(false)}>All Exam category</div>
                                    <div className="choose_exams_nav_bottom_line mb-3"></div>
                                </div>
                                <div className="show_popular_exams" style={{ display: "block" }}>
                                    <div className="row modal_margin_bottom">
                                        {this.state.popular_exams_data.map((data, idx) => {
                                            return (
                                                <Card className="col-4 choose_popular_exam_cards" onClick={() => this.toggleL2PopularExams(idx)} id={`card_${idx}`} key={`popular_exams${idx}`}>
                                                    <RiCheckboxCircleFill id={`card_tick_${idx}`} className="card_tick" style={{ opacity: "0" }}></RiCheckboxCircleFill>
                                                    <div className="choose_exam_cards_content">
                                                        <div className="choose_popular_exam_cards_img_container">
                                                            <img className="choose_popular_exam_cards_img" loading='lazy' src={`${BASE_URL}${data.image}`} alt='img'></img>
                                                        </div>
                                                        <div className="choose_popular_cards_exam_name" id={`choose_popular_cards_exam_name${idx}`}>{data.name}</div>
                                                    </div>
                                                </Card>
                                            );
                                        })}
                                    </div>
                                </div>
                                <div className="show_all_exam_category" style={{ display: "none" }}>
                                    <div className="row modal_margin_bottom">
                                        {this.state.all_exams_data.map((data, idx) => {
                                            return (
                                                <Card className="col-4 choose_popular_exam_cards" onClick={() => this.openAddMoreExamsPage2(data.name, data.url)} key={`all_exams${idx}`}>
                                                    <div className="choose_exam_cards_content" >
                                                        <div className="choose_all_exam_cards_img_container">
                                                            <img className="choose_all_exam_cards_img" loading='lazy' src={`${BASE_URL}/${data.image_url}`} alt='img'></img>
                                                        </div>
                                                        <div className="choose_popular_cards_exam_name">{data.name}</div>
                                                    </div>
                                                </Card>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        </Modal.Body>
                        <div className="add_more_exams_button_bottom_nav" >
                            <button className="add_more_examsl0_button" onClick={() => this.openl2page()} id="select_exam" style={{ display: "block" }} >Select an Exam</button>
                        </div>
                        <div className="add_more_exams_button_bottom_nav all_exam_category_button" style={{ display: "none" }}>
                            <button className="add_more_examsl0_button" >Select an Exam Category</button>
                        </div>
                    </Modal>
                    <AddMoreExamsScreen2 ref={this.add_more_exam_page2_ref}></AddMoreExamsScreen2>
                    <L2Page ref={this.ref_l2_page} preventautoload={true} />
                </div>
            </div>
        )
    }
}

export default AddMoreExamsScreen1


