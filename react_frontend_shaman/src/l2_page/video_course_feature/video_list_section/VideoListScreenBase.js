import { Component, createRef } from 'react';
import { BASE_URL, getCookie, banner_styles, error_dialog_button, formatDate, getDownloadedData, isAppUpdatedToLatestVersion, isIosMwebOpened, getParamValueOrPathNameFromMwebURL } from '../../../Constant';
import { Loader } from '../../../general_components/loader/Loader';
import { Modal } from 'react-bootstrap';
import CartPage from '../../cart_page/cart_page';
import styles from './VideoListScreenBase.module.css';
import CardImages from '../../../general_components/CardImage';
import ErrorHandling from '../../../general_components/ErrorHandling';
import ShowStudyMaterialModal from '../../../general_components/ShowStudyMaterialModal';
import CourseHighLightsAndDescription from '../../../general_components/CourseHighLightsAndDescription';
import video_icon from './assets/vdo_icon.png';
import Search from '../../../general_components/Search/Search';
import VideoListCard from './VideoListCard';

export default class VideosListScreenBase extends Component {
    /*
        This class is defined to show the list of videos present inside a course.
        Props received by this class-
        1. paymentSuccessCallback - It's a function which is called to refresh the L2 page after purchase
        2. folder_id - It's value depends on the parent component:
            (i) null - when received from L2Page or from VideoCourseScreen component because in these cases, it is obvious that video course has no folders in it.
            (ii) not null - when received from ParentFolderScreen component.
        3. video_course_api_response - DS of 'video_course_api_response.video_course_details' is mentioned below:
            0 - course_id
            1 - course name
            2 - course logo desktop
            3 - course logo mobile
            4 - original price
            5 - current price
            6 - [
                    [
                        video_id,
                        video_name,
                        video_duration,
                        video_thumbnail_link,
                        is_video_free,
                        study_material_data,
                        folder_id,
                        folder_name
                    ]
            ]
            7 - is_course_purchased
            8 - course_validity
    */
    constructor(props) {
        super(props);

        this.state = {
            api_call_data_loading: isAppUpdatedToLatestVersion(5.5) && !isIosMwebOpened() ? true : false,
            show_iframe_loader_video_player: false,
            show_iframe_modal_video_player: false,
            show_video_player_error_dialog: null,
            iframe_url_cart_page: null,
            vc_play_resume_cookie_data: this.getLatestVideoPlayDataFromCookies(),
            study_material_data: null,
            show_loader_pdf_viewer: false,
            show_api_call_error_msg: null,
            loader_text: null,
            downloaded_videos_data: [],
            iframe_video_player_url: null,
            // As the search parameter is empty and it should have all the data that need to be listed, it is initialised with the initial data that need to be rendered. This search_filter_data variable will have filtered data from Search component
            search_filter_data: this.props.video_course_api_response.video_course_details[6]
        };
        this.ref_iframe_video_player = createRef();
        this.ref_modal_video_player = createRef();
        if (isAppUpdatedToLatestVersion(5.5)) {
            // Only get executed when app is updated.
            this.updateDownloadedData();
        }
    }

    updateDownloadedData = () => {
        // Get the downloaded data and remove loader.
        getDownloadedData('video_ds', this.props.video_course_api_response.video_course_details[0], (downloaded_videos_data) => {
            this.setState({ 
                downloaded_videos_data: downloaded_videos_data,
                // Loader state will set to true if 'video_id' is present in URL as it implies the case of playing video from URL
                api_call_data_loading: getParamValueOrPathNameFromMwebURL('video_id') ? true : false
            });
        })
    }

    getCookieJSONVideoKeyName = (video_course_id, video_id) => {
        return `${video_course_id}_${video_id}`;
    }

    getLatestVideoPlayDataFromCookies = () => {
        // This function is called in constructor so that data will persist even after refresh
        let currently_relevant_videos_data = {}, play_resume_cookie_value = getCookie('eg_vc_play_resume');
        if (play_resume_cookie_value !== null) {
            play_resume_cookie_value = JSON.parse(atob(play_resume_cookie_value));
            // Keep only those keys which are relevant to current course/folder
            this.props.video_course_api_response.video_course_details[6].filter(video_ds => video_ds[6] === this.props.folder_id).forEach((data) => {
                let key = this.getCookieJSONVideoKeyName(this.props.video_course_api_response.video_course_details[0], data[0]);
                if (key in play_resume_cookie_value) {
                    // Setting the video completion percent based on the resume time stored in cookie
                    let completed_video_percent, player_time = play_resume_cookie_value[key];
                    if (player_time === -1) {
                        completed_video_percent = 0;
                    } else if (player_time === 0) {
                        completed_video_percent = 100;
                    } else {
                        completed_video_percent = Math.ceil((player_time / data[2]) * 100);
                    }
                    currently_relevant_videos_data[key] = [player_time, completed_video_percent];
                }
            });
        }
        return currently_relevant_videos_data;
    }

    showStudyMaterialModal = (data) => {
        // DS of data = [pdf_id, pdf_name, video_id, video_name]
        this.setState({ study_material_data: data });
    }

    errorStateHandler = (error_msg = null, return_error_msg = false) => {
        // It will either set/reset the error message state or return the error message based on the arguments it received.
        if (return_error_msg) { return this.state.show_api_call_error_msg; }
        this.setState({ show_api_call_error_msg: error_msg });
    }

    updateIframeVideoPlayerStates = (loader_state, modal_state, video_url = null, callback = null) => {
        this.setState({
            show_iframe_loader_video_player: loader_state,
            show_iframe_modal_video_player: modal_state,
            iframe_video_player_url: video_url
        }, () => {
            if (callback) callback();
        });
    }

    openCartPage = (cart_page_url) => {
        // Open the cart page when to purchase the course.
        this.setState({
            iframe_url_cart_page: cart_page_url
        });
    }

    // Forward the 'calculateDescriptionHeight' function to the course highlight and description(child compoennt)
    calculateDescriptionHeight = () => {
        if (this.childRef) {
            this.childRef.calculateDescriptionHeight();
        }
    };

    updateLoaderState = (loader_state) => {
        this.setState({ api_call_data_loading: loader_state });
    }

    render() {
        return (
            <div className='h-100'>
                {this.state.api_call_data_loading
                    ? <Loader />
                    : null
                }
                <div className='d-flex flex-column' style={{ height: '97%'}}>
                    <div className='row'>
                        <div className='col-12'>
                            <div style={banner_styles}>
                                <CardImages image_src={`${BASE_URL}${this.props.video_course_api_response.video_course_details[3]}`} />
                            </div>
                            <div className={styles.video_module_info}>
                                <span className='d-flex align-items-center' style={{ fontWeight: '520', fontSize: '0.75em', background: '#FFC224', padding: '0 5px', borderRadius: '5px'}}><img style={{height: '13px', marginInlineEnd: '3px'}} src={video_icon} alt="video_icon_vdo_courses" /> {this.props.video_course_api_response.video_course_details[6].filter(video_ds => video_ds[6] === this.props.folder_id).length} <span style={{ fontWeight: '400', marginInlineStart: '3px'}}>{ this.props.video_course_api_response.video_course_details[6].length > 1 ? this.props.translate('courses.video_course.videos') : this.props.translate('courses.video_course.video') }</span></span>
                                {this.props.video_course_api_response.video_course_details[8] !== null
                                    ? <span style={{ fontWeight: '520', fontSize: '0.75em' }}>
                                        {this.props.video_course_api_response.video_course_details[7]
                                            ? `${this.props.translate('courses.video_course.valid_till')}: \u200E${formatDate(this.props.video_course_api_response.video_course_details[8])}`
                                            : <> {this.props.translate('courses.video_course.validity')}: <span style={{color: '#995229'}}>{this.props.video_course_api_response.video_course_details[8]} {this.props.video_course_api_response.video_course_details[8] > 1 ? this.props.translate('courses.video_course.days') : this.props.translate('courses.video_course.day')}</span></>
                                        }
                                    </span>
                                    : null
                                }
                            </div>
                            {/*  
                                1. - "ref={(ref) => this.childRef = ref}"" Pass reference to Parent Component
                                2. - refrence = https://stackoverflow.com/questions/37647061/how-do-i-access-refs-of-a-child-component-in-the-parent-component#answer-46467721
                            */}
                            <CourseHighLightsAndDescription translate={this.props.translate} course_api_response = {this.props.video_course_api_response.video_course_details} course_key="video_course_key" ref={(ref) => this.childRef = ref}/>
                        </div>
                    </div>
                    <div className='flex-grow-1' style={{ margin: '0.83em 0.7em' }}>
                        <div className='d-flex justify-content-between my-2 mx-1'>
                            <div className='' style={{ fontSize: '12px'}}><b>{this.props.translate('courses.video_course.modules_completed')}</b></div>
                            <div style={{ fontWeight: '520', fontSize: '0.85em' }}>
                                {Object.values(this.state.vc_play_resume_cookie_data).filter(node => node[1] === 100).length < 10 
                                    ? `${Object.values(this.state.vc_play_resume_cookie_data).filter(node => node[1] === 100).length > 0 
                                        ? `0${Object.values(this.state.vc_play_resume_cookie_data).filter(node => node[1] === 100).length}` 
                                        : '0'
                                    }` 
                                    : `${Object.values(this.state.vc_play_resume_cookie_data).filter(node => node[1] === 100).length}`
                                }
                            </div>
                        </div>
                        <div className='row' style={{ ...(this.state.search_filter_data?.length === 0 && { height: '90%' }) }}>
                            {this.props.video_course_api_response.video_course_details[6].length > 1 
                                ? <Search data_to_be_filtered={this.props.video_course_api_response.video_course_details[6]} setFilteredData={(data) => this.setState({ search_filter_data: data })} is_folder_screen={false} search_placeholder={this.props.translate('courses.search_placeholder.video')}/>
                                : null
                            }
                            {this.state.search_filter_data.filter(video_ds => video_ds[6] === this.props.folder_id).map((data, index) => {
                                return (
                                    <div className={`col-12 col-md-6 col-sm-6 ${index % 2 === 1 ? 'ps-md-0 ps-sm-0' : ''}`} key={data[0]}>
                                        <VideoListCard
                                            video_course_api_response={this.props.video_course_api_response}
                                            data={data}
                                            getLatestVideoPlayDataFromCookies={this.getLatestVideoPlayDataFromCookies}
                                            getCookieJSONVideoKeyName={this.getCookieJSONVideoKeyName}
                                            updateIframeVideoPlayerStates={this.updateIframeVideoPlayerStates}
                                            openCartPage={this.openCartPage}
                                            updateLoaderState={this.updateLoaderState}
                                            updateVideoCoursePlayResumeCookieData={() => this.setState({ vc_play_resume_cookie_data: this.getLatestVideoPlayDataFromCookies() })}
                                            showVideoPlayerErrorDialogMsg={
                                                (duration) => this.setState({ show_video_player_error_dialog: <>{'We are optimizing your video for a better experience.'}<br />{`Please try again after ${duration + ' hrs'}.`}</> })
                                            }
                                            showStudyMaterialModal={this.showStudyMaterialModal}
                                            refs={{
                                                ref_iframe_video_player: this.ref_iframe_video_player,
                                                ref_modal_video_player: this.ref_modal_video_player
                                            }}
                                            errorStateHandler={this.errorStateHandler}
                                            updateLoaderText={this.updateLoaderText}
                                            downloaded_videos_data={this.state.downloaded_videos_data}
                                            updateDownloadedData={this.updateDownloadedData}
                                            translate={this.props.translate}
                                        />
                                    </div>
                                )
                            })}
                        </div>
                    </div>
                </div>
                <Modal ref={this.ref_modal_video_player} show={this.state.show_iframe_modal_video_player} fullscreen={true}>
                    <Modal.Body style={{ padding: "0" }}>
                        {this.state.show_iframe_loader_video_player
                            ? <Loader />
                            : null
                        }
                        <iframe src={this.state.iframe_video_player_url} ref={this.ref_iframe_video_player} title="iframe" style={{ display: "block", width: "100%", height: "100%" }} />
                    </Modal.Body>
                </Modal>
                <Modal show={this.state.show_video_player_error_dialog !== null} centered={true}>
                    <Modal.Body style={{ textAlign: 'center' }}>{this.state.show_video_player_error_dialog}</Modal.Body>
                    <Modal.Footer style={{ padding: '0.4rem', justifyContent: 'center' }}>
                        <button style={error_dialog_button} onClick={() => { this.setState({ show_video_player_error_dialog: null }) }}>OK</button>
                    </Modal.Footer>
                </Modal>
                {/* Modal for study material pdfs */}
                {this.state.study_material_data !== null
                    ? <ShowStudyMaterialModal app_language={this.props.app_language} course_api_response={this.props.video_course_api_response.video_course_details} study_material_data={this.state.study_material_data} hideStudyMaterialModal={() => this.setState({ study_material_data: null })} is_video_pdf={true} />
                    : null
                }
                {this.state.iframe_url_cart_page ? <CartPage translate={this.props.translate} iframe_url_cart_page={this.state.iframe_url_cart_page} paymentSuccessCallback={this.props.paymentSuccessCallback} resetCartPageModalState={() => this.openCartPage(null)}/> : null}
                {this.state.show_api_call_error_msg !== null
                    ? <ErrorHandling errorStateHandler={this.errorStateHandler} />
                    : null
                }
            </div>
        )
    }
}