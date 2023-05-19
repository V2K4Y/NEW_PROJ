import { Component } from 'react';
import styles from './LiveClassLectures.module.css';
import { AiOutlineCalendar, AiOutlineClockCircle, AiOutlineHourglass } from "react-icons/ai";

export default class LiveClassLectures extends Component {

    render() {
        return (
            <div style={{ backgroundColor: this.props.lecture_ind % 2 === 0 ? "color(srgb 0.835 0.8225 0.8225 / 0.2)" : "white", borderRadius: '0px', boxShadow: '0px 0px 0px 0px', padding: '0.5rem 0.7rem', flex: '1 1 auto' }}>
                <div className='row'>
                    <div className={`col-1 ${styles.lecture_no}`}>{`${this.props.lecture_ind + 1}.`}</div>
                    <div className={`col-11 ${styles.lecture_details}`}>
                        <div className={styles.lecture_title}>{this.props.lecture_name}</div>
                        <div>
                            <AiOutlineCalendar />
                            <span className={styles.live_class_lecture_icons_text}> {(new Date(this.props.lecture_date).getDate()).toString().padStart(2, '0')}/{(new Date(this.props.lecture_date).getMonth() + 1).toString().padStart(2, '0')}/{new Date(this.props.lecture_date).getFullYear()}
                                <span style={{ fontSize: '1rem', color: 'rgb(33, 37, 41)' }}> | </span>
                            </span>
                            <AiOutlineClockCircle />
                            <span className={styles.live_class_lecture_icons_text}> {new Date(this.props.lecture_date).toLocaleString('en-us', { hour: '2-digit', minute: '2-digit', hour12: true })}
                                <span style={{ fontSize: '1rem', color: 'rgb(33, 37, 41)' }}> | </span>
                            </span>
                            <AiOutlineHourglass />
                            <span className={styles.live_class_lecture_icons_text}>{this.props.lecture_duration} mins</span>
                        </div>
                    </div>
                </div>
            </div>
        )
    }
}
