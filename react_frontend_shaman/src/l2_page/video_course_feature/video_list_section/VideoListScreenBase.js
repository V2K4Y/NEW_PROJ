import { Component, createRef } from 'react';
import { egAPICall, BASE_URL, randString, getIframeEventHandler } from '../../../Constant';
import { Loader } from '../../../general_components/loader/Loader';
import { Card, Modal } from 'react-bootstrap';
import play from '../../../assests/play.svg';
import lock from '../../../assests/lock.svg';
import thumbnail_loader from './asset/iphone-spinner.gif';
import CartPage from '../../cart_page/cart_page';
import styles from './VideoListScreenBase.module.css';

export default class VideosListScreenBase extends Component {
    constructor(props) {
        super(props);

        this.state = {
            api_call_data_loading: false,
            video_player_url: null,
            iframe_url_cart_page: null,
            video_thumbnail_loader: {}
        };
        this.ref_iframe_video_player = createRef();
        this.ref_modal_video_player = createRef();
        this.ref_cart_page = createRef();
    }

    async handleVideoClick(video_id, is_video_free) {
        // show video if it is free to play or user purchase the video course package
        if (is_video_free || this.props.video_course_api_response.video_course_details[7]) {
            this.setState({
                api_call_data_loading: true
            });
            let opt_req_parameters = {
                data: {
                    'action': 'get_video_course_selected_video_play_url',
                    'course_id': this.props.video_course_api_response.video_course_details[0],
                    'video_id': video_id
                },
                method: 'POST',
            };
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
                        });
                    }
                });
            });
        } else {
            // If video is not free then open the cart page
            this.setState({ iframe_url_cart_page: BASE_URL + `/cart/exam_package/0?vdco_id=${this.props.video_course_api_response.video_course_details[0]}` }, () => {
                this.ref_cart_page.current.cartPageToggleModal();
            });
        }
    }

    refreshVideoListScreen = async () => {
        this.setState({ api_call_data_loading: true });
        await this.props.refreshParentResponseState();
        this.setState({ api_call_data_loading: false });
    }

    videoThumbnailLoad(video_id) {
        this.setState({
            video_thumbnail_loader: {
                ...this.state.video_thumbnail_loader,
                [video_id]: false
            }
        });
    }

    render() {
        return (
            <div>
                {this.state.api_call_data_loading
                    ? <Loader />
                    : null
                }
                <div>
                    <div className='row'>
                        <div className='col-12'>
                            <img src={`${BASE_URL}${this.props.video_course_api_response.video_course_details[3]}`} className={styles.video_list_banner} alt="course banner" />
                            <div className={styles.video_module_info}>
                                <h6 style={{ fontWeight: '520', fontSize: '0.85em' }}>Module Completed</h6>
                                <span style={{ color: '#995229', fontWeight: '520', fontSize: '0.85em' }}>0/{this.props.video_course_api_response.video_course_details[6].filter(video_ds => video_ds[6] === this.props.folder_id).length}</span>
                            </div>
                        </div>
                    </div>
                    <div style={{ margin: '3.5% 3%' }}>
                        {this.props.video_course_api_response.video_course_details[6].length !== 0 && this.props.video_course_api_response.video_course_details[6].filter(video_ds => video_ds[6] === this.props.folder_id).map((data) => {
                            return (
                                <Card className={styles.video_list_card} key={data[0]} onClick={() => this.handleVideoClick(data[0], data[4])}>
                                    <Card.Body style={{ padding: '0rem' }}>
                                        <div className="row">
                                            <div className={`col-3  ${styles.video_list_card_img_container}`}>
                                                <img className={styles.video_thumbnail_loader} loading='lazy' src={thumbnail_loader} alt='img-loader' style={{ display: this.state.video_thumbnail_loader[data[0]] === undefined ? 'block' : 'none' }}></img>
                                                <img className={styles.video_list_card_img} loading='lazy' src={data[3].replace("www.dropbox.com", "dl.dropbox.com")} alt='thumbnail-img' onLoad={() => { this.videoThumbnailLoad(data[0]) }}></img>
                                                <img className={styles.video_play_pause_img} loading='lazy' src={(this.props.video_course_api_response.video_course_details[7]) || data[4] ? play : lock} alt='play-pause-img' style={{ display: this.state.video_thumbnail_loader[data[0]] === undefined ? 'none' : 'block' }}></img>
                                            </div>
                                            <div className="col-7" style={{ margin: 'auto 0' }}>
                                                <div className="row">
                                                    <span className={`col-12 ${styles.video_list_card_section}`} style={{ fontWeight: '500', fontSize: '0.9em' }}>{data[1]}</span>
                                                </div>
                                                <div className="row">
                                                    <span className={`col-12 ${styles.video_list_card_section}`} style={{ fontSize: '0.85em', color: '#995229' }}>{(Math.ceil(data[2] / 60)) > 1 ? `${Math.ceil(data[2] / 60)} mins` : `${Math.ceil(data[2] / 60)} min`}</span>
                                                </div>
                                            </div>
                                        </div>
                                    </Card.Body>
                                </Card>
                            )
                        })}
                    </div>
                </div>
                <Modal ref={this.ref_modal_video_player} show={this.state.video_player_url !== null} fullscreen={true}>
                    <Modal.Body style={{ padding: "0" }}>
                        <iframe src={this.state.video_player_url} ref={this.ref_iframe_video_player} title="iframe" style={{ display: "block", width: "100%", height: "100%" }} />
                    </Modal.Body>
                </Modal>
                {this.state.iframe_url_cart_page ? <CartPage ref={this.ref_cart_page} iframe_url_cart_page={this.state.iframe_url_cart_page} paymentSuccessCallback={this.refreshVideoListScreen} /> : null}
            </div>
        )
    }
}