import { Component } from 'react';
import { importAllImages } from '../../../../Constant';
import styles from './LiveClassPurchasedCourseScreen.module.css';
import LiveClassScheduleData from './LiveClassScheduleData';

const images = importAllImages(require.context('../../assets', false, /\.(gif|jpe?g|svg)$/));

export default class LiveClassPurchasedCourseScreen extends Component {
    constructor(props) {
        super(props);

        this.state = {
            active_live_class_data: [],
            inactive_live_class_data: [],
            active_tab: null
        };
    }

    toggleLiveClassScreen(is_active_live_class_screen) {
        // Set the active tab
        this.setState({
            active_tab: is_active_live_class_screen ? 0 : 1
        });
    }

    preparePurchasedCourseSubjectsData() {
        let subject_details = Object.entries(JSON.parse(this.props.live_class_purchased_course_details.course_description).subjects);
        let live_class_data = this.props.live_class_purchased_course_details.scheduled_classes_in_course;
        if (subject_details.length > 0) {
            // Mapping subjects data using subject id if subject available
            // Here we are appending subject data into scheduled classes based on subject id
            for (let i = 0; i < live_class_data.length; i++) {
                for (let j = 0; j < subject_details.length; j++) {
                    if (live_class_data[i][1] === subject_details[j][0]) {
                        live_class_data[i].push(subject_details[j][1]);
                    }
                }
            }
        } else {
            // Appending 'undefined' if subject not available for consistency of final prepared DS. 
            // Additionally equality check with 'undefined' will later be used to make decisions as well.
            for (let i = 0; i < live_class_data.length; i++) {
                live_class_data[i].push(undefined);
            }
        }
        this.setState({
            active_live_class_data: live_class_data.filter(data => data[9] === true),
            inactive_live_class_data: live_class_data.filter(data => data[9] === false)
        }, () => {
            // If active live class is available then 'Upcoming Classes' will show first
            if (this.state.active_live_class_data.length !== 0) {
                this.toggleLiveClassScreen(true);
            } else {
                this.toggleLiveClassScreen(false);
            }
        });
    }

    getSnapshotBeforeUpdate(prev_props) {
        function getDataHash(data) {
            let object_hash = "";
            for (let i = 0; i < data.length; ++i) {
                for (let j = 0; j < data[i].length; ++j) {
                    object_hash += String(data[i][j]);
                }
            }
            return object_hash;
        }
        // Comparing props value to detect whether it gets changed or not
        if (getDataHash(prev_props.live_class_purchased_course_details.scheduled_classes_in_course) !== getDataHash(this.props.live_class_purchased_course_details.scheduled_classes_in_course)) {
            return true;
        }
        return null;
    }

    componentDidUpdate(_, __, props_changed) {
        /* 
        Will take the value returned by 'getSnapshotBeforeUpdate' and call the function accordingly.
        As we need to call 'preparePurchasedCourseSubjectsData()' function in two cases - 
        1. When component renders which is taken care by 'componentDidMount'
        2. When we refresh the api call, we also need to update the state here. To do this, we are comparing props change
           through 'getSnapshotBeforeUpdate' and call this function whenever props get changed.
        */
        if (props_changed) {
            this.preparePurchasedCourseSubjectsData();
        }
    }

    componentDidMount() {
        this.preparePurchasedCourseSubjectsData();
    }

    render() {
        return (
            <div className='h-100 d-flex flex-column'>
                <div className={`row  ${styles.live_class_header_tab}`}>
                    <div className={`col text-center ${this.state.active_tab === 0 ? styles.active_tab_list : styles.inactive_tab_list}`} onClick={() => this.toggleLiveClassScreen(true)}>Upcoming Classes</div>
                    <div className={`col text-center ${this.state.active_tab === 1 ? styles.active_tab_list : styles.inactive_tab_list}`} onClick={() => this.toggleLiveClassScreen(false)}>Past Classes</div>
                </div>
                <div>
                    <div style={{ display: this.state.active_tab === 0 ? 'block' : 'none' }}>
                        <div className='row'>
                            {this.state.active_live_class_data.length !== 0 && this.state.active_live_class_data.map((data, index) => {
                                return (
                                    <div className={`col-md-6 col-sm-6 ${index % 2 === 1 ? 'ps-md-0 ps-sm-0' : ''}`} key={data[0]}>
                                        <LiveClassScheduleData live_class_data={data} getZoomSDKCredentials={this.props.getZoomSDKCredentials} />
                                    </div>
                                )
                            })}
                        </div>
                    </div>
                    <div style={{ display: this.state.active_tab === 1 ? 'block' : 'none' }}>
                        <div className='row'>
                            {this.state.inactive_live_class_data.length !== 0 && this.state.inactive_live_class_data.map((data, index) => {
                                return (
                                    <div className={`col-md-6 col-sm-6 ${index % 2 === 1 ? 'ps-md-0 ps-sm-0' : ''}`} key={data[0]}>
                                        <LiveClassScheduleData live_class_data={data} playVideo={this.props.playVideo} downloadRecordedVideo={this.props.downloadRecordedVideo} downloaded_videos_data={this.props.downloaded_videos_data} course_data={this.props.course_data} updateDownloadedData={this.props.updateDownloadedData} />
                                    </div>
                                )
                            })}
                        </div>
                    </div>
                </div>
                {(this.state.active_live_class_data.length === 0 && this.state.active_tab === 0) || (this.state.inactive_live_class_data.length === 0 && this.state.active_tab === 1)
                    ? <div className={`d-flex justify-content-center align-items-center h-100 ${styles.live_class_not_available}`}>
                        <div>
                            <img className={styles.live_class_not_available_img} loading='lazy' src={images['unpurchased_course.svg']} alt='course not availabe'></img>
                            <div className={styles.live_class_not_available_msg}>
                                {this.state.active_tab === 0 ? 'No Upcoming Classes!' : 'No Past Classes!'}
                            </div>
                        </div>
                    </div>
                    : null
                }
            </div>
        )
    }
}