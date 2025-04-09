import { Component } from 'react';
import styles from './LiveClassLectures.module.css';
import { AiOutlineCalendar, AiOutlineClockCircle, AiOutlineHourglass } from "react-icons/ai";
import { convertTimeIntoHrsMinsOrSecs, formatTimeWithLocalizedAMPM } from '../../../../Constant';

export default class LiveClassLectures extends Component {

    render() {
        return (
            <div style={{ backgroundColor: this.props.lecture_idx % 2 === 0 ? "color(srgb 0.835 0.8225 0.8225 / 0.2)" : "white", borderRadius: '0px', boxShadow: '0px 0px 0px 0px', padding: '0.5rem 0.7rem', flex: '1 1 auto' }}>
                <div className='row'>
                    <div className={`col-1 ${styles.lecture_no}`}>{`${this.props.lecture_idx + 1}.`}</div>
                    <div className={`col-11 ${styles.lecture_details}`}>
                        <div className={styles.lecture_title}>{this.props.lecture_name}</div>
                        <div>
                            <div className="d-inline-block">
                                <AiOutlineCalendar />
                                <span className={styles.live_class_lecture_icons_text}>
                                    &nbsp;{(new Date(this.props.lecture_date).getDate()).toString().padStart(2, '0')}/{(new Date(this.props.lecture_date).getMonth() + 1).toString().padStart(2, '0')}/{new Date(this.props.lecture_date).getFullYear()}
                                    <span style={{ fontSize: '1rem', color: 'rgb(33, 37, 41)' }}>&nbsp;|&nbsp;</span>
                                </span>
                            </div>
                            <div className="d-inline-block">
                                <AiOutlineClockCircle />
                                <span className={styles.live_class_lecture_icons_text}>
                                    &nbsp;{formatTimeWithLocalizedAMPM(this.props.lecture_date)}
                                    <span style={{ fontSize: '1rem', color: 'rgb(33, 37, 41)' }}>&nbsp;|&nbsp;</span>
                                </span>
                            </div>
                            <div className="d-inline-block">
                                <AiOutlineHourglass />
                                <span className={styles.live_class_lecture_icons_text}>{convertTimeIntoHrsMinsOrSecs(this.props.lecture_duration)}</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        )
    }
}
