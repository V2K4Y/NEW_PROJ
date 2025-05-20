import { Component, useContext } from 'react';
import { Accordion, Card , useAccordionButton, AccordionContext } from 'react-bootstrap';
import { convertTimeIntoHrsMinsOrSecs, isIosMwebOpened, importAllImages, isAppUpdatedToLatestVersion, overflow_multiline_text_style, formatTimeWithLocalizedAMPM, formatDate } from '../../../../Constant';
import styles from './LiveClassScheduleData.module.css';
import live_class_started from '../../../../assests/video_arrow.svg';
import { AiOutlineClockCircle, AiOutlineHourglass } from "react-icons/ai"
import ShowStudyMaterialModal from '../../../../general_components/ShowStudyMaterialModal';
import { CircularProgressbar, buildStyles } from 'react-circular-progressbar';
import plusIcon from '../../../live_class_feature/assets/plus_circle.svg';
import minusIcon from '../../../live_class_feature/assets/minus_circle.svg';
import live_icon from '../../../live_class_feature/assets/live_icon.gif';

const images = importAllImages(require.context('../../../../assests', false, /\.(gif|jpe?g|svg)$/));

function CustomToggleAccordionButton({ subject_name, teacher_name, eventKey, is_live_class_started, translate, app_language }) {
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
                <div className='col-10 d-flex flex-column' style={{ paddingRight: '0' }}>
                    <div className='d-flex'>
                        <span className={styles.overflow_text} style={{ fontWeight: '600', textAlign: 'left' }}>{subject_name}</span>
                        {is_live_class_started
                            ? <span className={styles.live_class_started} style={{ marginBottom: '5px', marginInlineStart: '5px' }}>
                                <span className={styles.live_class_text} style={{ marginBottom: '2px'}}></span>
                                <span> {translate('courses.live_class.live')}</span>
                            </span>
                            : null
                        }
                    </div>
                    <span className={styles.overflow_text} style={{ fontSize: '0.9em', textAlign: app_language === 'ar' ? 'right' : 'left' }}>{translate('courses.live_class.by')} {teacher_name}</span>
                </div>
                <div className='col-2 d-flex justify-content-end'>
                    {!is_current_event_key
                        ? <img src={plusIcon} loading='lazy' alt='expand' style={{ width: '1.38em' }} />
                        : <img src={minusIcon} loading='lazy' alt='collapse' style={{ width: '1.38em' }} />
                    }
                </div>
            </div>
        </button>
    );
}

export default class LiveClassScheduleData extends Component {
    constructor(props) {
        super(props);

        this.state = {
            live_class_download_completed: false,
            study_material_data: null,
            show_progress_bar: false,
            download_percent: 0,
            download_live_class_schedule_id: null
        };

        // When live class started then we will get zoom meeting id and password, so checking that condition and also class is active or not
        this.is_live_class_started = this.props.live_class_data[3] !== null && this.props.live_class_data[4] !== null && this.props.live_class_data[9];
    }

    async joinLiveClass(live_class_schedule_id, zoom_meeting_id, zoom_meeting_password) {
        // To join the class if started
        if (this.checkIsLiveClassStarted()) {
            await this.props.getZoomSDKCredentials(zoom_meeting_id, zoom_meeting_password, live_class_schedule_id);
        }
    }

    async playOrDownloadRecordedVideo(live_class_schedule_id, live_class_name, duration_minutes, is_download = false) {
        if (is_download) {
            this.setState({ show_progress_bar: true, download_live_class_schedule_id: live_class_schedule_id }, async () => {
                // Download recorded video
                await this.props.downloadRecordedVideo(live_class_schedule_id, live_class_name, duration_minutes, () => {
                    this.setState({ live_class_download_completed: true }, () => {
                        // Update download data so that when user try to  access content, it should fetch it from local storage
                        this.props.updateDownloadedData();
                    });
                }, (percent) => {
                    this.setState({ download_percent: percent });
                }, (show_progress_bar) => {
                    this.setState({ show_progress_bar: show_progress_bar});
                });
            });
        } else {
            //  To play the recorded Video
            await this.props.playVideo(live_class_schedule_id, duration_minutes);
        }
        
    }

    showStudyMaterialModal = (data) => {
        // DS of data = [pdf_id, pdf_name, video_id, video_name]
        this.setState({ study_material_data: data });
    }

    checkIsLiveClassStarted = () => {
        if (this.props.is_sorting_by_subject) {
            let is_live_class_started = this.props.live_class_data[2].filter((data) => {
                return data[3] !== null && data[4] !== null && data[9]
            })
            return is_live_class_started.length > 0;
        } else {
            return this.props.live_class_data[3] !== null && this.props.live_class_data[4] !== null && this.props.live_class_data[9];
        }
    }

    componentDidUpdate(prevProps) {
        if (prevProps.is_sorting_by_subject !== this.props.is_sorting_by_subject) {
            // Whenever is_sorting_by_subject props state updated then this function is called.
            this.checkIsLiveClassStarted();
        }
    }

    /*
        Data details of 'this.props.live_class_data'-
        0 - id
        1 - subject_id
        2 - lecture_name
        3 - zoom_meeting_id
        4 - zoom_meeting_password
        5 - meeting_scheduled_date
        6 - duration_minutes
        7 - dropbox_video_available
        8 - attendee_count
        9 - is_schedule_active
        10 - live_stream_url
        11 - study_material_data - [[pdf_id, pdf_name]]
        12 - is_recording_enabled
        13 - ['subject_name', 'teacher_name']
    */

    render() {
        return (
            <>
                {!this.props.is_sorting_by_subject
                    ? <Card className={styles.live_class_card} style={{ minHeight: this.props.live_class_data.slice(-1)[0] !== undefined ? '7rem' : '6rem' }} onClick={() => { this.joinLiveClass(this.props.live_class_data[0], this.props.live_class_data[3], this.props.live_class_data[4]) }}>
                        <Card.Body className='d-flex align-items-center' style={{ padding: '1rem 0rem', maxHeight: '7rem' }}>
                            <div className='row w-100 m-0'>
                                <div className='col-6 d-flex flex-column align-items-start justify-content-center' style={{ lineHeight: '1.3', fontFamily: 'poppins', padding: '0', paddingInlineStart: '12px' }}>
                                    {this.is_live_class_started
                                        ? <span className={styles.live_class_started} style={{ marginBottom: '5px' }}>
                                            <span className={styles.live_class_text}></span>
                                            <span> {this.props.translate('courses.live_class.live')}</span>
                                        </span>
                                        : null
                                    }
                                    {this.props.live_class_data.slice(-1)[0] !== undefined ? <span className={styles.subject_name}>{this.props.live_class_data.slice(-1)[0][0].toUpperCase()}</span> : null}
                                    <span className={styles.lecture_name} style={overflow_multiline_text_style}>{this.props.live_class_data[2]}</span>
                                    {this.props.live_class_data.slice(-1)[0] !== undefined ? <span className={styles.teacher_name}>{this.props.translate('courses.live_class.by')} {this.props.live_class_data.slice(-1)[0][1]}</span> : null}
                                    {!this.props.live_class_data[9] && this.props.live_class_data[8] > 0
                                        ? <span>
                                            <span style={{ fontSize: '0.8rem', marginInlineStart: '2px', color: 'rgba(122, 125, 142, 0.99)' }}>{this.props.live_class_data[8]} {this.props.live_class_data[8] > 1 ? this.props.translate('courses.live_class.attendee') + 's' : this.props.translate('courses.live_class.attendee')}</span>
                                        </span>
                                        : null
                                    }
                                </div>
                                <div className='col-6 d-flex justify-content-end' style={{ padding: '0', paddingInlineEnd: '12px' }}>
                                    <div className='d-flex flex-column justify-content-center align-items-center'>
                                        {this.props.live_class_data[9]
                                            ? <>
                                                <span className={styles.live_class_scheduled_date}>{formatDate(this.props.live_class_data[5])}</span>
                                                <div style={{ marginTop: '5px' }}>
                                                    <div className="d-inline-block">
                                                        <AiOutlineClockCircle style={{ color: '#9f1d1d' }} />
                                                        <span style={{ margin: '0px 2px', fontSize: '0.84rem' }}> {formatTimeWithLocalizedAMPM(this.props.live_class_data[5])}</span>
                                                    </div>
                                                    <div className="d-inline-block">
                                                        <AiOutlineHourglass style={{ color: '#9f1d1d', marginInlineStart: '3px' }} />
                                                        <span style={{ marginInlineStart: '-3px', fontSize: '0.84rem' }}> {convertTimeIntoHrsMinsOrSecs(this.props.live_class_data[6])}</span>
                                                    </div>
                                                    {this.is_live_class_started
                                                        ? <span style={{ fontSize: '0.84rem', textAlign: 'center', marginTop: '5px', display: 'block' }}>
                                                            {this.props.translate('courses.live_class.join')} {this.props.translate('courses.live_class.class')}
                                                            <img style={{ width: '10%', marginInlineStart: '5px', transform: this.props.app_language === 'ar' ? 'rotate(180deg)' : '' }} src={live_class_started} alt='live_class_started'></img>
                                                        </span>
                                                        : null
                                                    }
                                                </div>
                                            </>
                                            : <>
                                                <div className='d-flex flex-column align-items-start justify-content-center' style={{ lineHeight: '17px' }}>
                                                    <div >
                                                        <img src={images['calendar.svg']} alt='' style={{ margin: '0', marginInlineEnd: '5px' }} />
                                                        <span style={{ color: '#838383', fontSize: '0.8rem' }}>{formatDate(this.props.live_class_data[5])}</span>
                                                    </div>
                                                    <div>
                                                        <img src={images['clock.svg']} alt='' style={{ marginInlineStart: '0px', marginInlineEnd: '2px' }} />
                                                        <span style={{ fontSize: '0.8rem', color: '#838383', marginTop: '0' }}> {convertTimeIntoHrsMinsOrSecs(this.props.live_class_data[6])}</span>
                                                    </div>
                                                </div>
                                            </>
                                        }
                                        <div className='d-flex' style={{ marginTop: '7px' }}>
                                            {/* Play/Download icon block */}
                                            {this.props.live_class_data[7]
                                                ? <div>
                                                    <img src={images['play_recorded_video.svg']} alt='play_video' onClick={() => this.playOrDownloadRecordedVideo(this.props.live_class_data[0], this.props.live_class_data[2], this.props.live_class_data[6])} />
                                                    {isAppUpdatedToLatestVersion(5.7) && !isIosMwebOpened()
                                                        ? this.state.live_class_download_completed || Object.keys(this.props.downloaded_videos_data).includes(`${this.props.live_class_data[0]}`)
                                                            ? <img src={images['download_completed.svg']} alt='download_live_class' style={{ marginInlineStart: '12px' }} />
                                                            : !(this.state.show_progress_bar && this.state.download_live_class_schedule_id !== null && this.state.download_live_class_schedule_id === this.props.live_class_data[0])
                                                                ? <img src={images['download.svg']} alt='download_live_class' style={{ marginInlineStart: '12px' }} onClick={() => this.playOrDownloadRecordedVideo(this.props.live_class_data[0], this.props.live_class_data[2], this.props.live_class_data[6], true)} />
                                                                : <div className='d-inline-block' style={{ width: '30px', height: '30px', marginInlineStart: '12px' }}>
                                                                    <CircularProgressbar value={this.state.download_percent} text={`${Math.round(this.state.download_percent)}%`}
                                                                        styles={buildStyles({
                                                                            pathColor: '#a31818',
                                                                            textColor: '#a31818',
                                                                            textSize: '26px',
                                                                        })}
                                                                    />
                                                                </div>
                                                        : null
                                                    }
                                                </div>
                                                : this.props.live_class_data[12]  && !this.props.live_class_data[7] && !this.props.live_class_data[9] 
                                                    ? (<div className="d-flex flex-column">
                                                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 50 50" width="20" height="20" style={{ margin: 'auto' }}> <circle cx="25" cy="25" r="20" fill="none" stroke="#D1D5DB" stroke-width="8"></circle> <circle cx="25" cy="25" r="20" fill="none" stroke="#EF4444" stroke-width="8" stroke-dasharray="125.6" stroke-dashoffset="62.8"> <animateTransform attributeName="transform" type="rotate" from="0 25 25" to="360 25 25" dur="1s" repeatCount="indefinite" /> </circle> </svg>
                                                        <span style={{ fontSize: '8.5px', fontWeight:'600' }}>{this.props.translate('courses.live_class.video_is_processing_text')}</span>
                                                    </div>)
                                                    : null
                                                }
                                            {/* Study Material Block */}
                                            {this.props.live_class_data[11]
                                                ? <>
                                                    {this.props.live_class_data[7]
                                                        ? <img src={images['separator.svg']} alt='' style={{ margin: '0 12px' }} />
                                                        : null
                                                    }
                                                    <img src={images['study_material.svg']} alt='' onClick={() => this.showStudyMaterialModal([this.props.live_class_data[11][0][0], this.props.live_class_data[11][0][1], this.props.live_class_data[0], this.props.live_class_data[2]])} />
                                                </>
                                                : null
                                            }
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </Card.Body>
                    </Card>
                    : <>
                        {this.props.live_class_data[2].length > 0 ?
                            <Accordion>
                                <div className={styles.accordion_container} style={{ marginBottom: '0.8rem', borderRadius: '8px', boxShadow: '1.5px 1.5px 6px 0px rgba(0, 0, 0, 0.1)' }}>
                                    <div className={styles.accordion_button_container}>
                                        <CustomToggleAccordionButton translate={this.props.translate} app_language={this.props.app_language} eventKey={`${this.props.live_class_data[0]}`} subject_name={this.props.live_class_data[1][0].toUpperCase()} teacher_name={this.props.live_class_data[1][1]} is_live_class_started={this.checkIsLiveClassStarted()} />
                                    </div>
                                    {this.props.live_class_data[2].map((lecture_data, lecture_idx) => {
                                        return (
                                            <Accordion.Collapse eventKey={`${this.props.live_class_data[0]}`} key={`idx_sub${lecture_idx}`}>
                                                <div className='d-flex' style={{ backgroundColor: lecture_idx % 2 === 0 ? "color(srgb 0.92 0.8878 0.8878 / 0.2)" : "white", borderRadius: '0px', boxShadow: '0px 0px 0px 0px', padding: '0.5rem 0.7rem', flex: '1 1 auto' }}>
                                                    <div className={`col-1 ${styles.lecture_no}`}>{`${lecture_idx + 1}.`}</div>
                                                    <div className={`col-11 ${styles.lecture_details}`}>
                                                        <div className='row d-flex justify-content-between align-items-center' style={{ marginInlineEnd: '0px' }}>
                                                            <div className='col-7' style={{ paddingInlineEnd: '0' }}>
                                                                <div className={styles.lecture_name} style={overflow_multiline_text_style}>{lecture_data[2]}
                                                                    {this.checkIsLiveClassStarted() ? <span><img src={live_icon} alt='live gif' style={{ width: '12px', marginInlineStart: '2px' }} /></span> : null}
                                                                </div>
                                                                <div>
                                                                    <img src={images['calendar.svg']} alt='' style={{ margin: '0', marginInlineEnd: '2px' }} />
                                                                    <span style={{ fontSize: '0.75em', marginInlineStart: '2px' }}>{formatDate(lecture_data[5], false)}
                                                                        <span style={{ fontSize: '1rem', color: 'rgb(33, 37, 41)' }}> | </span>
                                                                    </span>
                                                                    <img src={images['clock.svg']} alt='' style={{ marginInlineStart: '0px', marginInlineEnd: '2px' }} /><span style={{ marginInlineStart: '-3px', fontSize: '0.75em' }}> {convertTimeIntoHrsMinsOrSecs(lecture_data[6])}</span>
                                                                </div>
                                                                {!lecture_data[9] && lecture_data[8] > 0
                                                                    ? <div>
                                                                        <span style={{ fontSize: '0.8rem', marginInlineStart: '2px', color: 'rgba(122, 125, 142, 0.99)' }}>{lecture_data[8]} {lecture_data[8] > 1 ? 'Attendees' : 'Attendee'}</span>
                                                                    </div>
                                                                    : null
                                                                }
                                                            </div>
                                                            <div className='col-5 d-flex pr-1 justify-content-end'>
                                                                {lecture_data[7]
                                                                    ? <div>  
                                                                        <img src={images['play_recorded_video.svg']} style={{ width: '22px' }} alt='play_video' onClick={() => this.playOrDownloadRecordedVideo(lecture_data[0], lecture_data[2],lecture_data[6])} />
                                                                        {isAppUpdatedToLatestVersion(5.7) && !isIosMwebOpened()
                                                                            ? (this.state.live_class_download_completed && this.state.download_live_class_schedule_id !== null && this.state.download_live_class_schedule_id === lecture_data[0])|| Object.keys(this.props.downloaded_videos_data).includes(`${lecture_data[0]}`)
                                                                                ? <img src={images['download_completed.svg']} style={{ marginInlineStart: '8px', width: '25px' }} alt='' />
                                                                                : !(this.state.show_progress_bar && this.state.download_live_class_schedule_id !== null && this.state.download_live_class_schedule_id === lecture_data[0])
                                                                                    ? <img src={images['download.svg']} alt='download_live_class' style={{ marginInlineStart: '12px', width: '25px' }} onClick={() => this.playOrDownloadRecordedVideo(lecture_data[0], lecture_data[2], lecture_data[6], true)} />
                                                                                    : <div className='d-inline-block' style={{ width: '22px', height: '22px', marginInlineStart: '12px' }}>
                                                                                        <CircularProgressbar value={this.state.download_percent} text={`${Math.round(this.state.download_percent)}%`}
                                                                                            styles={buildStyles({
                                                                                                pathColor: '#a31818',
                                                                                                textColor: '#a31818',
                                                                                                textSize: '26px',
                                                                                            })}
                                                                                        />
                                                                                    </div>
                                                                            : null
                                                                        }
                                                                    </div>
                                                                    : lecture_data[12]  && !lecture_data[7] && !lecture_data[9] 
                                                                        ? (<div className="d-flex flex-column">
                                                                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 50 50" width="20" height="20" style={{ margin: 'auto' }}> <circle cx="25" cy="25" r="20" fill="none" stroke="#D1D5DB" stroke-width="8"></circle> <circle cx="25" cy="25" r="20" fill="none" stroke="#EF4444" stroke-width="8" stroke-dasharray="125.6" stroke-dashoffset="62.8"> <animateTransform attributeName="transform" type="rotate" from="0 25 25" to="360 25 25" dur="1s" repeatCount="indefinite" /> </circle> </svg>
                                                                                <span style={{ fontSize: '8.5px', fontWeight: '600'}}>{this.props.translate('courses.live_class.video_is_processing_text')}</span>
                                                                            </div>)
                                                                        : null
                                                                }
                                                                {lecture_data[11]
                                                                    ? <>
                                                                        {lecture_data[7]
                                                                            ? <img src={images['separator.svg']} alt='' style={{ margin: '0 8px' }} />
                                                                            : null
                                                                        }
                                                                        <img src={images['study_material.svg']} style={{ width: '22px' }} alt='' onClick={() => this.showStudyMaterialModal([lecture_data[11][0][0], lecture_data[11][0][1], lecture_data[0], lecture_data[2]])}
                                                                        />
                                                                    </>
                                                                    : null
                                                                }
                                                                {lecture_data[3] !== null && lecture_data[4] !== null && lecture_data[9]
                                                                    ? <span className={styles.live_class_list_join_btn} onClick={() => { this.joinLiveClass(lecture_data[0], lecture_data[3], lecture_data[4]) }}>{this.props.translate('courses.live_class.join')}</span>
                                                                    : null
                                                                }
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            </Accordion.Collapse>
                                        )
                                    })}
                                </div>
                            </Accordion>
                            : null}
                    </>
                }
                {/* Modal for study material pdfs */}
                {this.state.study_material_data !== null
                    ? <ShowStudyMaterialModal translate={this.props.translate} app_language={this.props.app_language} course_api_response={this.props.course_data} study_material_data={this.state.study_material_data} hideStudyMaterialModal={() => this.setState({ study_material_data: null })} is_video_pdf={false} />
                    : null
                }
            </>
        )
    }
}