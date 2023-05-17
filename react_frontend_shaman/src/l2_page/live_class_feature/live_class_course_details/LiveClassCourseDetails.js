import { Component, createRef } from 'react';
import { BASE_URL, egAPICall } from '../../../Constant';
import { Modal } from 'react-bootstrap';
import $ from 'jquery';
import { MdArrowBackIosNew, MdOutlineExpandMore, MdOutlineExpandLess } from "react-icons/md";
import { Loader } from '../../../general_components/loader/Loader';
import styles from './LiveClassCourseDetails.module.css';
import LiveClassUnpurchasedCourseScreen from './unpurchased_courses/LiveClassUnpurchasedCourseScreen';

export default class LiveClassCourseDetails extends Component {
    constructor(props) {
        super(props);

        this.state = {
            show_modal_course_details_screen: false,
            api_call_data_loading: false,
            is_text_expanded: false,
            show_expand_collapse_arrow: false,
            live_class_course_details: [],
        };
        this.ref_live_class_unpurchased_course_screen = createRef();
        this.ref_course_description = createRef();
    }

    async load(course_id) {
        // Show the loader
        this.setState({ api_call_data_loading: true });
        // API call for unpurchased course
        let url = `/api/v2/cart/exam_package/0?lcco_id=${course_id}`;
        let resp = await egAPICall(url, null, null);
        this.setState({
            live_class_course_details: resp.result.data.live_class_course_details,
            show_modal_course_details_screen: true
        }, () => {
            if ($(this.ref_course_description.current).height() > 48) {
                // Setting height based on the full content
                $(this.ref_course_description.current).css("height", '3rem');
                this.setState({ show_expand_collapse_arrow: true });
            }
            this.ref_live_class_unpurchased_course_screen.current.updateUnpurchasedCourseData();
        });
    }

    expandDescriptionText() {
        // To expand and collapse the description text and adding animation to it
        this.setState({
            is_text_expanded: !this.state.is_text_expanded
        }, () => {
            if (this.state.is_text_expanded) {
                let reduced_height = $(this.ref_course_description.current).height();
                $(this.ref_course_description.current).css("height", "auto");
                let full_height = $(this.ref_course_description.current).height();
                $(this.ref_course_description.current).height(reduced_height);
                $(this.ref_course_description.current).animate({ height: full_height }, 500);
            } else {
                $(this.ref_course_description.current).animate({ height: "3em" }, 500);
            }
        });
    }

    render() {
        return (
            <>
                {this.state.api_call_data_loading
                    ? <Loader />
                    : null
                }
                <Modal show={this.state.show_modal_course_details_screen} fullscreen={true} onEntered={() => { this.setState({ api_call_data_loading: false }) }}>
                    <Modal.Header style={{ padding: '0.8rem 0 0 0', flexDirection: 'column', alignItems: 'flex-start', border: '0' }}>
                        <div className='row' style={{ width: '100%', margin: '0px', alignItems: 'center' }}>
                            <div className='col-1' style={{ marginLeft: '-7px' }}>
                                <MdArrowBackIosNew onClick={() => { this.setState({ show_modal_course_details_screen: false }); }} />
                            </div>
                            <div className='col-2' style={{ height: '9vh', border: '1px solid grey', borderRadius: '5px', padding: '0' }}>
                                <img style={{ width: '100%', height: '100% ' }} src={`${BASE_URL}${this.state.live_class_course_details[4]}`} alt='live_class_img'></img>
                            </div>
                            <div className='col-9' style={{ lineHeight: '1.2' }}>
                                <div style={{ fontSize: '1.2em', fontWeight: '700' }}>{this.state.live_class_course_details[1]}</div>
                                {this.state.live_class_course_details.length !== 0
                                    ? <span className={styles.langauge_batch_info}><b>Language:</b> {this.props.language_json[parseInt(this.state.live_class_course_details[13])].fullname} | <b>Batch:</b> {(new Date(this.state.live_class_course_details[7]).toLocaleDateString('en-US', { day: 'numeric', month: 'short' })).split(" ").reverse().join(" ")} to {(new Date(this.state.live_class_course_details[8]).toLocaleDateString('en-US', { day: 'numeric', month: 'short' })).split(" ").reverse().join(" ")}</span>
                                    : null
                                }
                            </div>
                        </div>
                        {this.state.live_class_course_details.length !== 0
                            ? <div className='row' style={{ margin: '5px 0 0 5px' }}>
                                <div style={{ padding: '0 10px' }}>
                                    <div ref={this.ref_course_description} style={{ overflow: 'hidden' }}><b>Description: </b>{JSON.parse(this.state.live_class_course_details[2]).about}</div>
                                    {this.state.show_expand_collapse_arrow
                                        ? <div className='d-flex justify-content-center' onClick={() => { this.expandDescriptionText() }}>
                                            {this.state.is_text_expanded ? <MdOutlineExpandLess /> : <MdOutlineExpandMore />}
                                        </div>
                                        : null
                                    }
                                </div>
                            </div>
                            : null
                        }
                    </Modal.Header>
                    <Modal.Body>
                        <LiveClassUnpurchasedCourseScreen ref={this.ref_live_class_unpurchased_course_screen} live_class_course_details={this.state.live_class_course_details} />
                    </Modal.Body>
                    <Modal.Footer style={{ padding: '0rem', border: '0px' }}>
                        <div className='row' style={{ width: '100%', margin: '0px' }}>
                            <div className={`col-6 ${styles.course_price_section}`}>
                                <div>
                                    <div style={{ paddingTop: '4px' }}>
                                        <span className={styles.live_class_discount_price}>{this.props.currency}{Math.ceil(this.state.live_class_course_details[5])}</span>
                                        <span className={styles.live_class_discount}>{Math.ceil(((this.state.live_class_course_details[6] - this.state.live_class_course_details[5]) / this.state.live_class_course_details[6]) * 100)}% OFF</span>
                                    </div>
                                    <div className={styles.live_class_original_price}><del>{this.props.currency}{Math.ceil(this.state.live_class_course_details[6])}</del></div>
                                </div>
                            </div>
                            <div className={`col-6 ${styles.buy_now_button_section}`}>BUY NOW</div>
                        </div>
                    </Modal.Footer>
                </Modal>
            </>
        )
    }
}