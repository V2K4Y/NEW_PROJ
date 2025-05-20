import { Component, useContext } from 'react';
import { convertTimeIntoHrsMinsOrSecs, formatDate, formatTimeWithLocalizedAMPM, importAllImages, overflow_multiline_text_style } from '../../../../Constant';
import { Card, Accordion, useAccordionButton, AccordionContext } from 'react-bootstrap';
import styles from './LiveClassUnpurchasedCourseScreen.module.css';
import video_arrow from '../../../../assests/video_arrow.svg';
import { AiOutlineHourglass, AiFillPlayCircle } from "react-icons/ai";
import image_loader from "../../../../general_components/loader/iPhone_loading.gif";
import LiveClassLectures from './LiveClassLectures';

const images = importAllImages(require.context('../../../live_class_feature/assets', false, /\.(gif|jpe?g|svg)$/));

function CustomToggleAccordionButton({ subject_name, teacher_name, eventKey, translate, app_language }) {
    // To customize Accordion button
    const { activeEventKey } = useContext(AccordionContext);
    const decoratedOnClick = useAccordionButton(eventKey);
    // 'activeEventKey' stores index of accordion in an array which are active/expanded.
    // And when there is only one subject then 'activeEventKey' stores index '0' as a string(due to 'defaultActiveKey' prop on Accordion) and when we collapse it, it becomes null.
    // So here we are checking both the condition to expand and collapse accordion.
    const is_current_event_key = typeof (activeEventKey) === 'object' && activeEventKey !== null ? activeEventKey.includes(eventKey) : activeEventKey === eventKey;

    return (
        <button type="button" style={{ width: '100%', border: '0' }} onClick={decoratedOnClick}>
            <div className='row' style={{ lineHeight: '1.4' }}>
                <div className='col-10 d-flex flex-column' style={{ paddingInlineEnd: '0' }}>
                    <span className={styles.overflow_text} style={{ fontWeight: '600', textAlign: app_language === 'ar' ? 'right' : 'left' }}>{subject_name}</span>
                    <span className={styles.overflow_text} style={{ fontSize: '0.9em', textAlign: app_language === 'ar' ? 'right' : 'left' }}>{translate('courses.live_class.by')} {teacher_name}</span>
                </div>
                <div className='col-2 d-flex justify-content-end'>
                    {!is_current_event_key
                        ? <img src={images['plus_circle.svg']} loading='lazy' alt='expand' style={{ width: '1.38em' }} />
                        : <img src={images['minus_circle.svg']} loading='lazy' alt='collapse' style={{ width: '1.38em' }} />
                    }
                </div>
            </div>
        </button>
    );
}

export default class LiveClassUnpurchasedCourseScreen extends Component {
    constructor(props) {
        super(props);

        this.state = {
            subject_details: [],
            free_live_class_data: [],
            show_loader_img: true
        };
    }

    /*
        DS of 'free live class course_data'-
            0 - subject_id
            1 - [subject_name, teacher_name]
            2 - list of free live class data
                0 - live class course name
                1 - meeting_scheduled_date
                2 - subject_id
                3 - duration_minutes
                4 - id
                5 - zoom meeting id
                6 - zoom meeeting password
                7 - dropbox_recorded_video_id 
                8 - is_free
                9 - host_explicitly_ended_meeting 
                10 - live_stream_id
                11 - study_material
                12 - recording_enabled
    */

    prepareUnpurchasedCourseData() {
        let free_live_class_data = [];
        const updateSubjectsFreeLiveClassData = (data_array, sub_id = null, sub_name_teacher = null) => {
            // Function to filter free live class
            let free_live_class_available = [];
            data_array.forEach(data => {
                if (data[8]) {
                    free_live_class_available.push(data);
                }
            })
            if (free_live_class_available.length > 0) {
                free_live_class_data.push([sub_id, sub_name_teacher, free_live_class_available]);
            }
        }
        let subject_details = Object.entries(JSON.parse(this.props.live_class_unpurchased_course_details[2]).subjects);
        if (subject_details.length === 0) {
            // If subjects key is empty then will filter the free live class directly on courses
            updateSubjectsFreeLiveClassData(this.props.live_class_unpurchased_course_details[11]);
            this.setState({
                subject_details: [],
                free_live_class_data: free_live_class_data
            });
        } else {
            let sub_data_indexes_to_remove = [];
            // Mapping subjects data using subject id
            subject_details.forEach((data, index) => {
                const subject_data = this.props.live_class_unpurchased_course_details[11].filter((sub_data) => sub_data[2] === data[0]);
                if (subject_data.length > 0) {
                    data.push(subject_data);
                } else {
                    // Stores the subject index which don't have any lectures in it
                    sub_data_indexes_to_remove.push(index);
                }
            });
            sub_data_indexes_to_remove.reverse().forEach(data => {
                // Removes subject without lectures
                subject_details.splice(data, 1);
            });
            subject_details.forEach((data) => {
                // Filtering free live class data
                updateSubjectsFreeLiveClassData(data.slice(-1)[0], data[0], data[1]);
            });
            this.setState({
                subject_details: subject_details,
                free_live_class_data: free_live_class_data
            });
        }
    }

    getSnapshotBeforeUpdate(prev_props) {
        function getDataHash(data) {
            let object_hash = "";
            for (let i = 0; i < data.length; ++i) {
                if (i === 11) {
                    for (let j = 0; j < data[i].length; ++j) {
                        object_hash += String(data[i][j]);
                    }
                } else {
                    object_hash += String(data[i]);
                }
            }
            return object_hash;
        }
        // Comparing props value to detect whether it gets changed or not
        if (getDataHash(prev_props.live_class_unpurchased_course_details) !== getDataHash(this.props.live_class_unpurchased_course_details)) {
            return true;
        }
        return null;
    }

    componentDidUpdate(_, __, props_changed) {
        /* 
        Will take the value returned by 'getSnapshotBeforeUpdate' and call the function accordingly.
        As we need to call 'prepareUnpurchasedCourseData()' function in two cases - 
        1. When component renders which is taken care by 'componentDidMount'
        2. When we refresh the api call, we also need to update the state here. To do this, we are comparing props change
           through 'getSnapshotBeforeUpdate' and call this function whenever props get changed.
        */
        if (props_changed) {
            this.prepareUnpurchasedCourseData();
        }
    }

    componentDidMount() {
        this.prepareUnpurchasedCourseData();
    }

    async joinLiveClass(zoom_meeting_id, zoom_meeting_password, is_live_class_active, live_class_schedule_id) {
        // To join the class if started
        if (zoom_meeting_id !== null && zoom_meeting_password !== null && is_live_class_active) {
            await this.props.getZoomSDKCredentials(zoom_meeting_id, zoom_meeting_password, live_class_schedule_id);
        }
    }

    async playDemoOrRecordedVideo(live_class_schedule_id = null, video_duration = null) {
        // If live_class_schedule_id is not null then it's a recorded video else it's a demo video
        if (live_class_schedule_id !== null) {
            await this.props.playVideo(live_class_schedule_id, video_duration);
        } else {
            await this.props.playVideo();
        }
    }

    render() {
        return (
            <>
                {this.props.live_class_unpurchased_course_details[10] !== null
                    ? <Card className={styles.demo_video_card} onClick={() => { this.playDemoOrRecordedVideo() }}>
                        <Card.Body style={{ padding: '0rem' }}>
                            <div className="row">
                                <div className={`col-3 col-sm-2 col-md-2 ${styles.demo_video_img_container}`}>
                                    <img className={styles.img_loader} loading='lazy' src={image_loader} alt='img-loader' style={{ display: this.state.show_loader_img ? 'block' : 'none', width: '1.7em' }}></img>
                                    <img className={styles.demo_video_img} loading='lazy' src={this.props.live_class_unpurchased_course_details[10].replace("www.dropbox.com", "dl.dropbox.com")} alt='demo-img' onLoad={() => { this.setState({ show_loader_img: false }) }}></img>
                                </div>
                                <div className="col-7 col-sm-9 col-md-9 d-flex flex-column justify-content-center" style={{ margin: 'auto 0' }}>
                                    <span className={`${styles.demo_video_title} ${styles.overflow_text}`} style={{ fontWeight: '500', fontSize: '0.9em' }}>{JSON.parse(this.props.live_class_unpurchased_course_details[9])[0]}</span>
                                    <span className={`${styles.free_demo_text}`}>{this.props.translate('courses.live_class.free_demo')}</span>
                                </div>
                                <div className="col-2 col-sm-1 col-md-1 m-auto">
                                    <img style={{ width: '1.5em', transform: this.props.app_language === 'ar' ? 'rotate(180deg)' : '' }} src={video_arrow} alt='video-arrow'></img>
                                </div>
                            </div>
                        </Card.Body>
                    </Card>
                    : null
                }
                {this.state.free_live_class_data.length !== 0
                    ? <>
                        <div style={{ marginBottom: '0.8rem', fontWeight: '600', fontFamily: 'poppins' }}>{this.props.translate('courses.live_class.free_class')}</div>
                        <div className={` d-flex ${styles.free_live_class_container}`} >
                            {this.state.free_live_class_data.map((data) => {
                                return (
                                    data.slice(-1)[0].map((lecture_data, lecture_idx) => {
                                        return (
                                            <Card className={styles.free_live_class} key={`idx_lecture${lecture_idx}`} onClick={() => { lecture_data[7] ? this.playDemoOrRecordedVideo(lecture_data[4], lecture_data[3]) : this.joinLiveClass(lecture_data[5], lecture_data[6], lecture_data[9], lecture_data[4]) }}>
                                                <Card.Body className='d-flex align-items-center' style={{ padding: '0rem' }}>
                                                    <div className='d-flex flex-column w-100'>
                                                        {lecture_data[5] !== null && lecture_data[6] !== null && lecture_data[9]
                                                            ? <span className={styles.live_class_started}>
                                                                <span className={styles.live_class_text}></span>
                                                                <span> {this.props.translate('courses.live_class.live')}</span>
                                                            </span>
                                                            : <div style={{ fontSize: '0.8rem' }}>
                                                                {(new Date() < new Date(lecture_data[1].replace(' ', 'T'))) 
                                                                    ? this.props.translate('courses.live_class.starts_on') + ' ' 
                                                                    : this.props.translate('courses.live_class.started_at') + ' '}
                                                                    <div className={`d-inline-block ${styles.free_live_class_date_time}`}>
                                                                        <div className="d-inline-block" style={{ backgroundColor: 'rgba(247, 200, 200, 0.75)', padding: '0px 4px' }}>
                                                                            {formatDate(lecture_data[1])} 
                                                                        </div>
                                                                        <div className="d-inline-block" style={{ padding: '0px 4px' }}>
                                                                            {formatTimeWithLocalizedAMPM(lecture_data[1])}
                                                                        </div>
                                                                    </div>
                                                            </div>
                                                        }
                                                        {data[1] !== null && data[1][0] !== null ? <div className={`${styles.free_live_class_subject} ${styles.overflow_text}`}>{data[1][0]}</div> : null}
                                                        <div className={styles.free_live_class_lecture_name} style={overflow_multiline_text_style}>{lecture_data[0]}</div>
                                                        <div className='row' style={{ lineHeight: '1.2', marginTop: '6px' }}>
                                                            <div className='col-9'>
                                                                {data[1] !== null && data[1][1] !== null 
                                                                    ? <div className={styles.overflow_text} style={{ fontSize: '0.8rem' }}>{this.props.translate('courses.live_class.by')} {data[1][1]}</div> 
                                                                    : null
                                                                }
                                                                <div>
                                                                    <AiOutlineHourglass style={{ marginInlineStart: '-3px', color: '#9f1d1d' }} />
                                                                        <span style={{ fontSize: '0.8rem', marginInlineStart: '2px' }}>
                                                                            {this.props.translate('courses.live_class.duration')}: {convertTimeIntoHrsMinsOrSecs(lecture_data[3])}
                                                                        </span>
                                                                </div>
                                                            </div>
                                                            {lecture_data[7]
                                                                ? <div className='col-3 d-flex justify-content-end'>
                                                                    <AiFillPlayCircle style={{ color: 'rgb(182, 34, 34)', fontSize: '2.2rem' }} />
                                                                </div>
                                                                : lecture_data[12]  && !lecture_data[7] && !lecture_data[9] 
                                                                    ? (<div className='col-3 d-flex justify-content-end'>
                                                                            <div className="d-flex flex-column">
                                                                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 50 50" width="20" height="20" style={{ margin: 'auto' }}> <circle cx="25" cy="25" r="20" fill="none" stroke="#D1D5DB" stroke-width="8"></circle> <circle cx="25" cy="25" r="20" fill="none" stroke="#EF4444" stroke-width="8" stroke-dasharray="125.6" stroke-dashoffset="62.8"> <animateTransform attributeName="transform" type="rotate" from="0 25 25" to="360 25 25" dur="1s" repeatCount="indefinite" /> </circle> </svg>
                                                                                <span style={{ fontSize: '8.5px', fontWeight: '600' }}>{this.props.translate('courses.live_class.video_is_processing_text')}</span>
                                                                            </div>
                                                                        </div>)
                                                                    : null
                                                            }
                                                        </div>
                                                    </div>
                                                </Card.Body>
                                            </Card>
                                        )
                                    })
                                )
                            })}
                        </div>
                    </>
                    : null
                }
                {this.state.subject_details.length !== 0
                    ? <>
                        <div className={styles.subject_lecture_title}>{this.props.translate('courses.live_class.sub')}</div>
                        <Accordion defaultActiveKey={this.state.subject_details.length === 1 ? '0' : ''} alwaysOpen={this.state.subject_details.length === 1 ? false : true}>
                            {this.state.subject_details.map((data, idx) => {
                                return (
                                    <div className={styles.accordion_container} key={data[0]} style={{ marginBottom: '0.8rem', borderRadius: '0.25rem', boxShadow: '1.5px 1.5px 6px 0px rgba(0, 0, 0, 0.1)' }}>
                                        <div className={styles.accordion_button_container}>
                                            <CustomToggleAccordionButton translate={this.props.translate} app_language={this.props.app_language} eventKey={`${idx}`} subject_name={data[1][0]} teacher_name={data[1][1]} />
                                        </div>
                                        {data.slice(-1)[0].map((lecture_data, lecture_idx) => {
                                            return (
                                                <Accordion.Collapse eventKey={`${idx}`} key={`idx_sub${lecture_idx}`}>
                                                    <LiveClassLectures lecture_idx={lecture_idx} lecture_name={lecture_data[0]} lecture_date={lecture_data[1]} lecture_duration={lecture_data[3]} />
                                                </Accordion.Collapse>
                                            )
                                        })}
                                    </div>
                                )
                            })}
                        </Accordion>
                    </>
                    : <>
                        <div className={styles.subject_lecture_title}>{this.props.translate('courses.live_class.lecture')}</div>
                        <div style={{ boxShadow: '1.5px 1.5px 6px 0px rgba(0, 0, 0, 0.1)' }}>
                            {this.props.live_class_unpurchased_course_details[11].map((lecture_data, lecture_idx) => {
                                return (
                                    <div className={styles.accordion_container} key={`lec_ind${lecture_idx}`}>
                                        <LiveClassLectures lecture_idx={lecture_idx} lecture_name={lecture_data[0]} lecture_date={lecture_data[1]} lecture_duration={lecture_data[3]} />
                                    </div>
                                )
                            })}
                        </div>
                    </>
                }
            </>
        )
    }
}