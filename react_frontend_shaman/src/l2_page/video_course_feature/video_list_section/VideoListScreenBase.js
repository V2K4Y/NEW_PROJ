import { Component, createRef } from 'react'
import { egAPICall, BASE_URL, randString, getIframeEventHandler } from '../../../Constant';
import { Loader } from '../../../general_components/loader/Loader';
import { Card, Modal } from 'react-bootstrap';
import play from '../../../assests/play.svg';
import lock from '../../../assests/lock.svg';
import CartPage from '../../cart_page/cart_page';
import styles from './VideoListScreenBase.module.css';

export default class VideosListScreenBase extends Component {
    constructor(props) {
        super(props);

        this.state = {
            video_course_details: [],
            api_call_data_loading: false,
            video_player_url: null,
            iframe_url_cart_page: null
        }
        this.video_course_id = null;
        this.ref_iframe_video_player = createRef();
        this.ref_modal_video_player = createRef();
        this.ref_cart_page = createRef();
    }

    async load(video_course_id) {
        // If data is already available for the course, then API call can be avoided
        if (this.video_course_id === video_course_id && this.state.video_course_details.length > 0) { return; }
        // Show loader
        this.video_course_id = video_course_id;
        this.setState({ api_call_data_loading: true });
        // Get data of videos and update state "video_course_details"
        let url = `/api/v2/cart/exam_package/0?vdco_id=${video_course_id}`;
        let resp = await egAPICall(url, null, null);
        this.setState({
            video_course_details: resp.result.data.video_course_details,
            api_call_data_loading: false
        });
    }

    async handleVideoClick(video_id, is_video_free) {
        // show video if it is free to play or user purchase the video course package
        if (is_video_free || this.state.video_course_details[7]) {
            this.setState({ 
                api_call_data_loading: true 
            })
            let opt_req_parameters = {
                data: {
                    'action': 'get_video_course_selected_video_play_url',
                    'course_id': this.video_course_id,
                    'video_id': video_id
                },
                method: 'POST',
            }
            // Get url of video player
            let url = '/api/v1/android/generic_handler';
            let resp = await egAPICall(url, null, null, opt_req_parameters);
            // Set video URL so that modal will show
            this.setState({
                video_player_url: resp.result.data,
            }, () => {
                // Set iframe event listener
                const ev_sign = randString(); this.ref_iframe_video_player.current.setAttribute('ev_sign', ev_sign);
                getIframeEventHandler(this.ref_modal_video_player, this.ref_iframe_video_player, ev_sign, (e) => {
                    if (e.data.if_action === 'close_video_player') {
                        this.setState({
                            video_player_url: null
                        });
                    } else if (e.data.if_action === 'video_player_ready') {
                        this.setState({
                            api_call_data_loading: false
                        })
                    }
                });
            });
        } else {
            // If video is not free then open the cart page
            this.setState({ iframe_url_cart_page: BASE_URL + `/cart/exam_package/0?vdco_id=${this.video_course_id}` }, () => {
                this.ref_cart_page.current.cartPageToggleModal();
            });
        }
    }

    render() {
        return (
            <div className="row">
                    {this.state.api_call_data_loading
                        ? <Loader />
                        : null
                    }
                    {this.state.video_course_details.length > 0
                        ? <div className="col-12">
                            <img src={`${BASE_URL}${this.state.video_course_details[3]}`} className={styles.video_list_banner} alt="course banner" />
                            <div className={styles.video_module_info}>
                                <h6 style={{ fontWeight: '520', fontSize: '3.5vw' }}>Module Completed</h6>
                                <span style={{ color: '#995229', fontWeight: '520', fontSize: '3.5vw' }}>0/{this.state.video_course_details[6].length}</span>
                            </div>
                            <div style={{ margin: '3.5% 3%' }}>
                                {this.state.video_course_details[6].length !== 0 && this.state.video_course_details[6].map((data) => {
                                    return (
                                        <Card className={styles.video_list_card} key={data[0]} onClick={() => this.handleVideoClick(data[0], data[4])}>
                                            <Card.Body style={{ padding: '0rem' }}>
                                                <div className="row" >
                                                    <div className={`col-3  ${styles.video_list_card_img_container}`}>
                                                        <img className={`text-center ${styles.video_list_card_img}`} loading='lazy' src={data[3]} alt='thumbnail-img'></img>
                                                        <img className={`text-center ${styles.video_play_pause_img}`} loading='lazy' src={(this.state.video_course_details[7]) || data[4] ? play : lock} alt='play-pause-img'></img>
                                                    </div>
                                                    <div className="col-7 d-flex align-items-center">
                                                        <div className="row">
                                                            <div className="row">
                                                                <span className={`col-12 ${styles.video_list_card_section}`} style={{ fontWeight: '500', fontSize: '3.8vw' }}>{data[1]}</span>
                                                            </div>
                                                            <div className="row">
                                                                <span className={`col-12 ${styles.video_list_card_section}`} style={{ fontSize: '3.5vw', color: '#995229' }}>{(Math.ceil(data[2] / 60)) > 1 ? `${Math.ceil(data[2] / 60)} mins` : `${Math.ceil(data[2] / 60)} min`}</span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            </Card.Body>
                                        </Card>
                                    )
                                })}
                            </div>
                        </div>
                        : null
                    }
                <Modal ref={this.ref_modal_video_player} show={this.state.video_player_url !== null} fullscreen={true} >
                    <Modal.Body style={{ padding: "0" }}>
                        <iframe src={this.state.video_player_url} ref={this.ref_iframe_video_player} title="iframe" style={{ display: "block", width: "100%", height: "100%" }} />
                    </Modal.Body>
                </Modal>
                {this.state.iframe_url_cart_page ? <CartPage ref={this.ref_cart_page} iframe_url_cart_page={this.state.iframe_url_cart_page} /> : null}
            </div>
        )
    }
}