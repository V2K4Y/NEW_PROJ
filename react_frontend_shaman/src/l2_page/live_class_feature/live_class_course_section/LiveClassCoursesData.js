import { Component } from 'react';
import { BASE_URL } from '../../../Constant';
import { Card, Badge } from 'react-bootstrap';
import styles from './LiveClassCoursesData.module.css';

export default class LiveClassCoursesData extends Component {

    render() {
        return (
            <>
                <Card className={styles.live_class_course_cards} >
                    <Card.Body style={{ padding: '0.7em', height: '16vh' }}>
                        {!this.props.data[10] && this.props.data[11]
                            ? <Badge className={`bg-success ${styles.free_demo_tag}`}>Free Demo</Badge>
                            : null
                        }
                        <div className="row" style={{ height: '100%' }}>
                            <div className={`col-3 ${styles.live_class_course_cards_img_container}`}>
                                <div style={{ height: '100%' }}>
                                    <img className={styles.live_class_course_cards_img} loading='lazy' src={`${BASE_URL}${this.props.data[5]}`} alt='course-img'></img>
                                </div>
                            </div>
                            <div className="col-9 d-flex flex-column justify-content-center" style={{ height: '100%', marginLeft: '-5px' }}>
                                <span className={`${styles.live_class_course_cards_section}`} style={{ fontWeight: '500', fontSize: '1.1em', lineHeight: '1.3', maxWidth: '80%' }}>{this.props.data[1]}</span>
                                <span className={`${styles.live_class_course_cards_section}`} style={{ color: 'grey', fontWeight: '400', fontSize: '0.8em' }}>Available in: {this.props.language_json[parseInt(this.props.data[3])].fullname}</span>
                                <span className={`${styles.live_class_course_cards_section}`} style={{ color: 'grey', fontWeight: '400', fontSize: '0.8em' }}>Batch: {new Date(this.props.data[8]).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })} to {new Date(this.props.data[9]).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                                {!this.props.data[10]
                                    ? <div>
                                        <span className={`${styles.live_class_course_cards_section}`} style={{ color: 'grey', fontWeight: '400' }}><del>₹{this.props.data[7]}</del>/-</span>
                                        <span className={`bg-success ${styles.live_class_discount}`}>{Math.ceil(((this.props.data[7] - this.props.data[6]) / this.props.data[7]) * 100)}% OFF</span>
                                        <span className={`${styles.live_class_discount_price}`}>₹{this.props.data[6]}/-</span>
                                    </div>
                                    : null
                                }
                            </div>
                        </div>
                    </Card.Body>
                </Card>
            </>
        )
    }
}