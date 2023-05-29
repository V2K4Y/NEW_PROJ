import { Component } from 'react';
import { Card } from 'react-bootstrap';
import styles from './LiveClassScheduleData.module.css';
import { IoIosPeople } from "react-icons/io"
import { AiOutlineClockCircle, AiOutlineHourglass, AiFillPlayCircle } from "react-icons/ai"


export default class LiveClassScheduleData extends Component {

    async playRecordedVideo(live_class_schedule_id) {
        //  To play the recorded Video
        await this.props.playVideo(live_class_schedule_id);
    }

    render() {
        return (
            <Card className={styles.live_class_card}>
                <Card.Body className='d-flex align-items-center' style={{ padding: '1rem 0rem' }}>
                    <div className='row w-100 m-0'>
                        <div className='col d-flex flex-column justify-content-center align-items-start' style={{ lineHeight: '1.3', fontFamily: 'poppins', padding: '0px 0px 0px 12px' }}>
                            {(this.props.live_class_data[10] !== undefined) ? <span style={{ fontSize: '0.84rem', color: 'rgb(117, 113, 113)' }}>{(this.props.live_class_data[10][1][0]).toUpperCase()}</span> : null}
                            <span style={{ fontWeight: '600' }}>{this.props.live_class_data[2]}</span>
                            {(this.props.live_class_data[10] !== undefined) ? <span style={{ fontSize: '0.8rem' }}>By {this.props.live_class_data[10][1][1]}</span> : null}
                        </div>
                        <div className='col d-flex flex-column justify-content-center align-items-end' style={{ padding: '0px 12px 0px 0px' }}>
                            <span className={styles.live_class_scheduled_date}>{(new Date(this.props.live_class_data[5]).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' }))}</span>
                            <span style={{ marginTop: '5px' }}>
                                {!this.props.live_class_data[9]
                                    ? <>
                                        <IoIosPeople style={{ fontSize: '1.3rem', color: 'rgba(122, 125, 142, 0.99)' }} />
                                        <span style={{ fontSize: '0.8rem', marginLeft: '2px', color: 'rgba(122, 125, 142, 0.99)' }}>Total Attendees: {this.props.live_class_data[8]}</span>
                                    </>
                                    : <>
                                        <AiOutlineClockCircle style={{ color: '#9f1d1d' }} /><span style={{ margin: '0px 2px', fontSize: '0.84rem' }}>{new Date(this.props.live_class_data[5]).toLocaleString('en-us', { hour: '2-digit', minute: '2-digit', hour12: true })}</span>
                                        <AiOutlineHourglass style={{ color: '#9f1d1d', marginLeft: '3px' }} /><span style={{ marginLeft: '-3px', fontSize: '0.84rem' }}> {this.props.live_class_data[6]} mins</span>
                                    </>
                                }
                            </span>
                            {!this.props.live_class_data[9] && this.props.live_class_data[7]
                                ? <span style={{ fontSize: '0.9rem', color: 'rgba(122, 125, 142, 0.99)' }} onClick={() => { this.playRecordedVideo(this.props.live_class_data[0]) }}>Play <AiFillPlayCircle style={{ color: '#9f1d1d' }} /></span>
                                : null
                            }
                        </div>
                    </div>
                </Card.Body>
            </Card>
        )
    }
}