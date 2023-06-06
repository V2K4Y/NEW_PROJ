import { Component } from 'react';
import { BASE_URL } from '../../../Constant';
import { Card } from 'react-bootstrap';
import lock from '../../../assests/lock.svg';
import pdf from './asset/pdf.svg';
import styles from './ELibraryListScreenBase.module.css';

export default class ELibraryListScreenBase extends Component {

    render() {
        return (
            <div className="row">
                {this.props.elibrary_course_api_response.length > 0
                    ? <div className="col-12">
                        <img src={`${BASE_URL}${this.props.elibrary_course_api_response[3]}`} className={styles.elibrary_list_banner} alt="course banner" />
                        <div style={{ margin: '3.5% 3%' }}>
                            {this.props.elibrary_course_api_response[6].map((data) => {
                                return (
                                    <Card className={styles.elibrary_list_card} key={data[0]} >
                                        <Card.Body style={{ padding: '0rem' }}>
                                            <div className="row" >
                                                <div className={`col-2  ${styles.ebook_pdf_img_container}`}>
                                                    <img className={`text-center ${styles.ebook_pdf_img}`} loading='lazy' src={pdf} alt='pdf-img'></img>
                                                </div>
                                                <div className="col-8" style={{ margin: 'auto 0' }}>
                                                    <div className="row">
                                                        <span className={`col-12 ${styles.ebook_name}`}>{data[1]}</span>
                                                    </div>
                                                </div>
                                                <div className="col-2" style={{ margin: 'auto 0' }}>
                                                    <div className="row">
                                                        {data[2]
                                                            ? <span className={`col-12 ${styles.ebook_view_option}`}>View</span>
                                                            : <img loading='lazy' src={lock} alt='lock-img'></img>
                                                        }
                                                    </div>
                                                </div>
                                            </div>
                                        </Card.Body>
                                    </Card>
                                )
                            })}
                        </div>
                    </div>
                    : null
                }
            </div>
        )
    }
}