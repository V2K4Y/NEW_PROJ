import { Component } from 'react';
import { Card } from 'react-bootstrap';
import { importAllImages, isAppUpdatedToLatestVersion, overflow_multiline_text_style } from '../../../../Constant';
import styles from './LiveClassScheduleData.module.css';
import live_class_started from '../../../../assests/video_arrow.svg';
import { IoIosPeople } from "react-icons/io";
import { AiOutlineClockCircle, AiOutlineHourglass } from "react-icons/ai"

const images = importAllImages(require.context('../../../../assests', false, /\.(gif|jpe?g|svg)$/));

export default class LiveClassScheduleData extends Component {
    constructor(props) {
        super(props);

        this.state = {
            live_class_download_completed: false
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
            // Download recorded video
            await this.props.downloadRecordedVideo(this.props.live_class_data[0], this.props.live_class_data[2], this.props.live_class_data[6], () => {
                this.setState({ live_class_download_completed: true })
            });
        } else {
            //  To play the recorded Video
            await this.props.playVideo(this.props.live_class_data[0], this.props.live_class_data[6]);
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
        11 - ['subject_name', 'teacher_name']
    */

    render() {
        return (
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
                            {this.props.live_class_data.slice(-1)[0] !== undefined ? <span className={styles.subject_name}>{this.props.live_class_data.slice(-1)[0][0].toUpperCase()}</span> : null }
                            <span className={styles.lecture_name} style={overflow_multiline_text_style}>{this.props.live_class_data[2]}</span>
                            {this.props.live_class_data.slice(-1)[0] !== undefined ? <span className={styles.teacher_name}>By {this.props.live_class_data.slice(-1)[0][1]}</span> : null}
                            {!this.props.live_class_data[9]
                                ? <span>
                                    <IoIosPeople style={{ fontSize: '1.3rem', color: 'rgba(122, 125, 142, 0.99)' }} />
                                    <span style={{ fontSize: '0.8rem', marginLeft: '2px', color: 'rgba(122, 125, 142, 0.99)' }}>Total Attendees: {this.props.live_class_data[8]}</span>
                                </span>
                                : null
                            }
                        </div>
                        <div className='col-6 d-flex flex-column justify-content-center align-items-end' style={{ padding: '0px 12px 0px 0px' }}>
                            <span className={styles.live_class_scheduled_date}>{(new Date(this.props.live_class_data[5]).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' }))}</span>
                            <span style={{ marginTop: '5px' }}>
                                {this.props.live_class_data[9]
                                    ? <>
                                        <AiOutlineClockCircle style={{ color: '#9f1d1d' }} /><span style={{ margin: '0px 2px', fontSize: '0.84rem' }}>{new Date(this.props.live_class_data[5]).toLocaleString('en-us', { hour: '2-digit', minute: '2-digit', hour12: true })}</span>
                                        <AiOutlineHourglass style={{ color: '#9f1d1d', marginLeft: '3px' }} /><span style={{ marginLeft: '-3px', fontSize: '0.84rem' }}> {this.props.live_class_data[6]} mins</span>
                                        {this.is_live_class_started
                                            ? <span style={{ fontSize: '0.84rem', textAlign: 'end', marginTop: '5px', display: 'block' }}>Join Class<img style={{ width: '10%', marginLeft: '5px' }} src={live_class_started} alt='live_class_started'></img></span>
                                            : null
                                        }
                                    </>
                                    : null
                                }
                            </span>
                            {this.props.live_class_data[7]
                                ? <div className='d-flex'>
                                    {isAppUpdatedToLatestVersion(5.7)
                                        ? this.state.live_class_download_completed || this.props.downloaded_videos_ids.includes(`${this.props.live_class_data[0]}`)
                                            ? <img src={images['download_completed.svg']} alt='download_live_class' />
                                            : <img src={images['download.svg']} alt='download_live_class' onClick={() => this.playOrDownloadRecordedVideo(true)} />
                                        : null
                                    }
                                    <img src={images['play.svg']} alt='play_video' style={{ marginLeft: '5px' }} onClick={() => this.playOrDownloadRecordedVideo()}/>
                                </div>
                                : null
                            }
                        </div>
                    </div>
                </Card.Body>
            </Card>
        )
    }
}