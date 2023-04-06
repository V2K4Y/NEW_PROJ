import { Component } from 'react';
import { custom_modal_styles } from '../../../Constant';
import { Card, Modal } from 'react-bootstrap';
import { MdArrowBackIosNew } from "react-icons/md";
import styles from './VideoParentScreen.module.css';
import video_arrow from '../../../assests/video_arrow.svg';
import video_img from './asset/video_img.svg';
import VideosListScreenBase from '../video_list_section/VideoListScreenBase';

export default class VideoParentScreenBase extends Component {
    constructor(props) {
        super(props);

        this.state = {
            select_video_folder_ds: null
        };
    }

    toggleModalVideosScreen(folder_ds) {
        this.setState({
            select_video_folder_ds: folder_ds
        });
    }

    render() {
        return (
            <div>
                <div className="row">
                    <div className="col-12">
                        <div style={{ margin: '3%' }}>
                            {Object.entries(this.props.video_course_api_response.folder_details).map((folder_ds) => {
                                return (
                                    <Card className={styles.video_parent_cards} key={folder_ds[0]} onClick={() => { this.toggleModalVideosScreen(folder_ds) }}>
                                        <Card.Body style={{ padding: '0.2rem' }}>
                                            <div className="row">
                                                <div className='col-2' style={{ width: '15%', margin: 'auto 0' }}>
                                                    <img loading='lazy' src={video_img} alt='img' />
                                                </div>
                                                <div className="col-8" style={{ margin: 'auto 0' }}>
                                                    <div className="row">
                                                        <span className={`col-12 ${styles.video_parent_cards_section}`} style={{ fontWeight: '500', fontSize: '0.9em' }}>{folder_ds[1]}</span>
                                                    </div>
                                                    <div className="row">
                                                        <span className={`col-12 ${styles.video_parent_cards_section}`} style={{ color: 'rgb(159, 29, 29)', fontWeight: '400', fontSize: '0.85em' }}>{this.props.video_course_api_response.video_course_details[6].filter(video_ds => video_ds[6] === (+folder_ds[0])).length > 1 ? `${this.props.video_course_api_response.video_course_details[6].filter(video_ds => video_ds[6] === (+folder_ds[0])).length} Videos` : `${this.props.video_course_api_response.video_course_details[6].filter(video_ds => video_ds[6] === (+folder_ds[0])).length} Video`}</span>
                                                    </div>
                                                </div>
                                                <div className="col-2 d-flex justify-content-end">
                                                    <img style={{ width: '85%' }} src={video_arrow} alt='video-arrow' />
                                                </div>
                                            </div>
                                        </Card.Body>
                                    </Card>
                                )
                            })}
                        </div>
                    </div>
                </div>
                {this.state.select_video_folder_ds !== null
                    ? <Modal show={this.state.select_video_folder_ds !== null} fullscreen={true}>
                        <Modal.Header style={{ justifyContent: 'unset' }}>
                            <MdArrowBackIosNew onClick={() => { this.toggleModalVideosScreen(null) }}></MdArrowBackIosNew>
                            <div style={{ marginLeft: '3%', fontWeight: '600' }}>{this.state.select_video_folder_ds[1]}</div>
                        </Modal.Header>
                        <Modal.Body style={custom_modal_styles.modal_body}>
                            <VideosListScreenBase refreshParentResponseState={this.props.refreshParentResponseState} video_course_api_response={this.props.video_course_api_response} folder_id={+this.state.select_video_folder_ds[0]} />
                        </Modal.Body>
                    </Modal>
                    : null
                }
            </div>
        )
    }
}