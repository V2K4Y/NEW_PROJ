import { Component } from 'react';
import { Card } from 'react-bootstrap';
import { convertTimeIntoHrsMinsOrSecs, isIosMwebOpened, importAllImages, isAppUpdatedToLatestVersion, overflow_multiline_text_style, getParamValueOrPathNameFromMwebURL } from '../../../../Constant';
import styles from './LiveClassScheduleData.module.css';
import live_class_started from '../../../../assests/video_arrow.svg';
import { AiOutlineClockCircle, AiOutlineHourglass } from "react-icons/ai"
import ShowStudyMaterialModal from '../../../../general_components/ShowStudyMaterialModal';
import { CircularProgressbar, buildStyles } from 'react-circular-progressbar';

const images = importAllImages(require.context('../../../../assests', false, /\.(gif|jpe?g|svg)$/));

export default class LiveClassScheduleData extends Component {
    constructor(props) {
        super(props);

        this.state = {
            live_class_download_completed: false,
            study_material_data: null,
            show_progress_bar: false,
            download_percent: 0
        };

        // When live class started then we will get zoom meeting id and password, so checking that condition and also class is active or not
        this.is_live_class_started = this.props.live_class_data[3] !== null && this.props.live_class_data[4] !== null && this.props.live_class_data[9];
    }

    async joinLiveClass(live_class_schedule_id) {
        // To join the class if started
        if (this.is_live_class_started) {
            await this.props.getZoomSDKCredentials(this.props.live_class_data[3], this.props.live_class_data[4], live_class_schedule_id);
        }
    }

    async playOrDownloadRecordedVideo(is_download = false) {
        if (is_download) {
            this.setState({ show_progress_bar: true }, async () => {
                // Download recorded video
                await this.props.downloadRecordedVideo(this.props.live_class_data[0], this.props.live_class_data[2], this.props.live_class_data[6], () => {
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
            await this.props.playVideo(this.props.live_class_data[0], this.props.live_class_data[6]);
        }
        
    }

    showStudyMaterialModal = (data) => {
        // DS of data = [pdf_id, pdf_name, video_id, video_name]
        this.setState({ study_material_data: data });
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
        12 - ['subject_name', 'teacher_name']
    */

    render() {
        return (
            <>
                <Card className={styles.live_class_card} style={{ minHeight: this.props.live_class_data.slice(-1)[0] !== undefined ? '7rem' : '6rem' }} onClick={() => { this.joinLiveClass(this.props.live_class_data[0]) }}>
                    <Card.Body className='d-flex align-items-center' style={{ padding: '1rem 0rem', maxHeight: '7rem' }}>
                        <div className='row w-100 m-0'>
                            <div className='col-6 d-flex flex-column align-items-start justify-content-center' style={{ lineHeight: '1.3', fontFamily: 'poppins', padding: '0px 0px 0px 12px' }}>
                                {this.is_live_class_started
                                    ? <span className={styles.live_class_started} style={{ marginBottom: '5px' }}>
                                        <span className={styles.live_class_text}></span>
                                        <span> LIVE</span>
                                    </span>
                                    : null
                                }
                                {this.props.live_class_data.slice(-1)[0] !== undefined ? <span className={styles.subject_name}>{this.props.live_class_data.slice(-1)[0][0].toUpperCase()}</span> : null}
                                <span className={styles.lecture_name} style={overflow_multiline_text_style}>{this.props.live_class_data[2]}</span>
                                {this.props.live_class_data.slice(-1)[0] !== undefined ? <span className={styles.teacher_name}>By {this.props.live_class_data.slice(-1)[0][1]}</span> : null}
                                {!this.props.live_class_data[9] && this.props.live_class_data[8] > 0
                                    ? <span>
                                        <span style={{ fontSize: '0.8rem', marginLeft: '2px', color: 'rgba(122, 125, 142, 0.99)' }}>{this.props.live_class_data[8]} {this.props.live_class_data[8] > 1 ? 'Attendees' : 'Attendee'}</span>
                                    </span>
                                    : null
                                }
                            </div>
                            <div className='col-6 d-flex justify-content-end' style={{ padding: '0px 12px 0px 0px' }}>
                                <div className='d-flex flex-column justify-content-center align-items-center'>
                                    {this.props.live_class_data[9]
                                        ? <>
                                            <span className={styles.live_class_scheduled_date}>{(new Date(this.props.live_class_data[5]).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' }))}</span>
                                            <span style={{ marginTop: '5px' }}>
                                                <AiOutlineClockCircle style={{ color: '#9f1d1d' }} /><span style={{ margin: '0px 2px', fontSize: '0.84rem' }}>{new Date(this.props.live_class_data[5]).toLocaleString('en-us', { hour: '2-digit', minute: '2-digit', hour12: true })}</span>
                                                <AiOutlineHourglass style={{ color: '#9f1d1d', marginLeft: '3px' }} /><span style={{ marginLeft: '-3px', fontSize: '0.84rem' }}> {this.props.live_class_data[6]} mins</span>
                                                {this.is_live_class_started
                                                    ? <span style={{ fontSize: '0.84rem', textAlign: 'center', marginTop: '5px', display: 'block' }}>Join Class<img style={{ width: '10%', marginLeft: '5px' }} src={live_class_started} alt='live_class_started'></img></span>
                                                    : null
                                                }
                                            </span>
                                        </>
                                        : <>
                                            <div className='d-flex flex-column align-items-start justify-content-center' style={{ lineHeight: '17px' }}>
                                                <div >
                                                    <img src={images['calendar.svg']} alt='' style={{ margin: '0 5px 0 0px' }} />
                                                    <span style={{ color: '#838383', fontSize: '0.8rem' }}>{(new Date(this.props.live_class_data[5]).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' }))}</span>
                                                </div>
                                                <div>
                                                    <img src={images['clock.svg']} alt='' style={{ marginLeft: '0px', marginRight: '2px' }} />
                                                    <span style={{ fontSize: '0.8rem', color: '#838383', marginTop: '0' }}> {convertTimeIntoHrsMinsOrSecs(this.props.live_class_data[6])}</span>
                                                </div>
                                            </div>
                                        </>
                                    }
                                    <div className='d-flex' style={{ marginTop: '7px' }}>
                                        {/* Play/Download icon block */}
                                        {this.props.live_class_data[7]
                                            ? <div>
                                                <img src={images['play_recorded_video.svg']} alt='play_video' onClick={() => this.playOrDownloadRecordedVideo()} />
                                                {isAppUpdatedToLatestVersion(5.7) && !isIosMwebOpened()
                                                    ? this.state.live_class_download_completed || Object.keys(this.props.downloaded_videos_data).includes(`${this.props.live_class_data[0]}`)
                                                        ? <img src={images['download_completed.svg']} alt='download_live_class' style={{ marginLeft: '12px' }}/>
                                                        : !this.state.show_progress_bar
                                                            ? <img src={images['download.svg']} alt='download_live_class' style={{ marginLeft: '12px' }} onClick={() => this.playOrDownloadRecordedVideo(true)} />
                                                            : <div className='d-inline-block' style={{ width: '30px', height: '30px', marginLeft: '12px' }}>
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
                {/* Modal for study material pdfs */}
                {this.state.study_material_data !== null
                    ? <ShowStudyMaterialModal course_api_response={this.props.course_data} study_material_data={this.state.study_material_data} hideStudyMaterialModal={() => this.setState({ study_material_data: null })} is_video_pdf={false} />
                    : null
                }
            </>
        )
    }
}