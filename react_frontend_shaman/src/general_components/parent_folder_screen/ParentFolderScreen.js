import { Component } from 'react';
import { custom_modal_styles, importAllImages } from '../../Constant';
import { Card, Modal } from 'react-bootstrap';
import styles from './ParentFolderScreen.module.css';
import video_arrow from '../../assests/video_arrow.svg';
import ELibraryListScreenBase from '../../l2_page/elibrary_feature/elibrary_list_section/ELibraryListScreenBase';
import VideosListScreenBase from '../../l2_page/video_course_feature/video_list_section/VideoListScreenBase';
import MdArrowBackIosNew from '../EGBackArrow';

const images = importAllImages(require.context('./assets', false, /\.(gif|jpe?g|svg)$/));

export default class ParentFolderScreen extends Component {
    constructor(props) {
        super(props);

        this.state = {
            select_folder_ds: null
        };
        this.data_index = this.props.is_video_course ? 6 : 3;
        this.course_feature_ui_name = this.props.is_video_course ? 'Video' : 'E-Book';
        this.course_details_key = this.props.is_video_course ? 'video_course_details' : 'ebook_course_details';
    }

    toggleModalScreen(folder_ds) {
        this.setState({ select_folder_ds: folder_ds });
    }

    render() {
        return (
            <>
                <div className="row">
                    <div className="col-12">
                        <div className='row' style={{ margin: '0.7em 0.2em' }}>
                            {Object.entries(this.props.course_api_response.folder_details).map((folder_ds) => {
                                return (
                                    <div className='col-12 col-md-6 col-sm-6' key={folder_ds[0]}>
                                        <Card className={styles.parent_cards} onClick={() => { this.toggleModalScreen(folder_ds) }}>
                                            <Card.Body style={{ padding: '0.2rem' }}>
                                                <div className="row">
                                                    <div className='col-2 m-auto'>
                                                        <img loading='lazy' src={this.props.is_video_course ? images['video_img.svg'] : images['elib_img.svg']} alt='img' />
                                                    </div>
                                                    <div className="col-8 d-flex flex-column ps-0" style={{ margin: 'auto 0' }}>
                                                        <span className={`${styles.parent_cards_section}`} style={{ fontWeight: '500', fontSize: '0.9em' }}>{folder_ds[1]}</span>
                                                        <span className={`${styles.parent_cards_section}`} style={{ color: 'rgb(159, 29, 29)', fontWeight: '400', fontSize: '0.85em' }}>
                                                            {this.props.course_api_response[this.course_details_key][6].filter(data =>  data[this.data_index ] === (+folder_ds[0])).length}&nbsp;
                                                            {this.props.course_api_response[this.course_details_key][6].filter(data => data[this.data_index] === (+folder_ds[0])).length > 1
                                                                ? this.course_feature_ui_name + 's'
                                                                : this.course_feature_ui_name
                                                            }
                                                        </span>
                                                    </div>
                                                    <div className="col-2 d-flex justify-content-end">
                                                        <img style={{ width: '1.8em' }} src={video_arrow} alt='video-arrow' />
                                                    </div>
                                                </div>
                                            </Card.Body>
                                        </Card>
                                    </div>
                                )
                            })}
                        </div>
                    </div>
                </div>
                {this.state.select_folder_ds !== null
                    ? <Modal show={this.state.select_folder_ds !== null} fullscreen={true}>
                        <Modal.Header style={{ justifyContent: 'unset' }}>
                            <MdArrowBackIosNew onClick={() => { this.toggleModalScreen(null) }}></MdArrowBackIosNew>
                            <div style={{ fontWeight: '600' }}>{this.state.select_folder_ds[1]}</div>
                        </Modal.Header>
                        <Modal.Body style={custom_modal_styles.modal_body}>
                            {this.props.is_video_course
                                ? <VideosListScreenBase refreshParentResponseState={this.props.refreshParentResponseState} video_course_api_response={this.props.course_api_response} folder_id={+this.state.select_folder_ds[0]} />
                                : <ELibraryListScreenBase refreshParentResponseState={this.props.refreshParentResponseState} elibrary_course_api_response={this.props.course_api_response[this.course_details_key]} folder_id={+this.state.select_folder_ds[0]} allow_e_books_download={this.props.course_api_response.allow_e_books_download}/>
                            }
                        </Modal.Body>
                    </Modal>
                    : null
                }
            </>
        )
    }
}