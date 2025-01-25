import { Component } from 'react';
import { Card } from 'react-bootstrap';
import styles from './VideoCourseCards.module.css';
import playIcon from './assets/play_icon.svg'
import cameraIcon from './assets/camera_icon.svg'
import CardImages from '../../general_components/CardImage.js';
import { BASE_URL, formatDate } from '../../Constant';
import ShowParentOrListScreenModal from '../../general_components/ShowParentOrListScreen.js';

export default class VideoCourseCards extends Component {
    /*
        This class is defined to show the video course cards of videos present inside a video course.
        Props received by this class-
        1. video_courses_data- DS of this prop is different for signle and multiple courses. 
            (a)- DS of 'video_courses_data' in case of one course-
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

            (b)- DS of 'video_courses_data'in case of multiple course-
                [
                    course_id,
                    course_name,
                    course_logo_mobile,
                    total_videos,
                    validity,
                    is_course_purchase
                ]
    */

    constructor(props) {
        super(props);

        this.state = {
            show_next_modal: false
        };
        // The only point of "video_course_id" as class variable is to help prevent repeated API calls during consecutive opening
        this.video_course_id = null;
    }

    toggleNextModal = (video_course_id) => {
        // Checking sameness of "video_course_id" will prevent extra API call when the same video course is being opened twice consecutively
        if (this.video_course_id === video_course_id) {
            this.setState({
                show_next_modal: true
            });
            return;
        }
        this.video_course_id = video_course_id;
        this.props.updateVideoCourseDataInState(true, video_course_id, () => {
            this.setState({
                show_next_modal: true
            });
        });
    }

    render() {
        return (
            <>
                {this.props.video_courses_data !== null
                    ?
                    <div className='mb-3'>
                        <div className='row'>
                            <div className='col-12'>
                                <div className={styles.course_heading}>VIDEO COURSES</div>
                                <div className={styles.course_sub_heading}>Learn, Revise & Clear Doubts with Video Lessons</div>
                            </div>
                        </div>
                        <div className='row m-0' style={{ overflowX: 'auto', flexWrap: 'nowrap', paddingBottom: '0.5em', minHeight: '210px' }}>
                            {this.props.video_courses_data.map((data, index) => {
                                return (
                                    <div className='col-5 col-sm-4 col-md-3 p-0 d-flex align-items-stretch' key={data[0]}>
                                        <Card className={styles.custom_video_card} onClick={() => this.toggleNextModal(data[0])}>
                                            <Card.Body className='d-flex flex-column align-items-center'>
                                                <div className='position-relative text-center' style={{ height: '4em', width: '100%' }}>
                                                    <CardImages image_src={`${BASE_URL}${this.props.video_courses_data.length === 1 ? data[3] : data[2]}`} />
                                                    <img className={styles.play_btn} src={playIcon} width={17} height={17} loading='lazy' alt="icon" />
                                                </div>
                                                <div className={styles.video_course_name}>{data[1]}</div>
                                                {(this.props.video_courses_data.length === 1 ? data[8] : data[4]) !== null
                                                    ? (this.props.video_courses_data.length === 1 ? data[7] : data[5]) === true
                                                        ? <div className={styles.video_course_validity}><span style={{ fontWeight: '600' }}>Valid Till :&nbsp;</span>{this.props.video_courses_data.length === 1 ? formatDate(data[8]).split(',')[0] : formatDate(data[4]).split(',')[0]}</div>
                                                        : <div className={styles.video_course_validity}><span style={{ fontWeight: '600' }}>Validity :&nbsp;</span>{this.props.video_courses_data.length === 1 ? (data[8] > 1 ? data[8] + ' Days' : data[8] + ' Day') : (data[4] > 1 ? data[4] + ' Days' : data[4] + ' Day')}</div>
                                                    : <span className={styles.video_course_validity}><span style={{ fontWeight: '600' }}>Validity:&nbsp;</span> Unlimited</span>
                                                }
                                                <div className={`${styles.total_videos} d-flex align-items-center justify-content-center`}>
                                                    <img src={cameraIcon} width={12} height={12} loading='lazy' alt="icon" />
                                                    <span className={styles.total_videos_count}>{this.props.video_courses_data.length === 1 ? data[6].length : data[3]}</span>
                                                    <span className={styles.videos_heading}>{this.props.video_courses_data.length === 1 ? (data[6].length > 1 ? 'Videos' : 'Video') : data[3] > 1 ? 'Videos' : 'Video'}</span>
                                                </div>
                                                <div className={styles.view_course_btn}>View Course</div>
                                            </Card.Body>
                                        </Card>
                                    </div>
                                )
                            })}
                        </div>
                    </div>
                    : null
                }
                {this.state.show_next_modal
                    ? <ShowParentOrListScreenModal paymentSuccessCallback={this.props.paymentSuccessCallback} course_api_response={this.props.video_course_api_response} hideModal={() => this.setState({ show_next_modal: false })} is_video_course={true} />
                    : null
                }
            </>
        )
    }
}