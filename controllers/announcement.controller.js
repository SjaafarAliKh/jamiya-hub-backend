const mongoose = require('mongoose');
const Announcement = require('../models/Announcement');
const Jamiya = require('../models/Jamiya');
const Membership = require('../models/Membership');

async function createAnnouncement(req, res) {
    try {
        const { title, body } = req.body || {};
        const { jamiyaId } = req.params;

        // Validate required fields
        if (!title || !body) {
            return res.status(400).json({
                message: 'Title and body are required.'
            });
        }

        // Validate Jamiya ID
        if (!mongoose.isValidObjectId(jamiyaId)) {
            return res.status(400).json({
                message: 'Invalid Jamiya ID.'
            });
        }
        
        // Check if Jamiya exists
        const jamiya = await Jamiya.findById(jamiyaId);

        if (!jamiya) {
            return res.status(404).json({
                message: 'Jamiya not found.'
            });
        }

        if (jamiya.organizer.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                message: 'Only the organizer can create announcements.'
            });
        }

        const announcement = await Announcement.create({
            title,
            body,
            jamiya: jamiyaId,
            author: req.user._id
        });

        return res.status(201).json(announcement);

    } catch (error) {
        return res.status(500).json({
            message: 'Internal Server Error'
        });
    }
}

const getAnnouncement = async (req, res) => {
    try {
        const { jamiyaId } = req.params;

        // Validate Jamiya ID
        if (!mongoose.isValidObjectId(jamiyaId)) {
            return res.status(400).json({
                message: 'Invalid Jamiya ID.'
            });
        }

        // Check if jamiya exists
        const jamiya = await Jamiya.findById(jamiyaId)

        if (!jamiya) {
            return res.status(404).json({
                message: 'Jamiya not found.'
            })
        }

        // Check if user is an active member
        const membership = await Membership.findOne({
            jamiya: jamiyaId,
            user: req.user._id,
            status: 'active'
        })

        if (!membership) {
            return res.status(403).json({
                message: 'You are not an active member of this jamiya.'
            })
        }

        // Get all announcements
        const announcements = await Announcement.find({
            jamiya: jamiyaId
        });

        return res.status(200).json(announcements);

    } catch (error) {
        console.error('Get announcements error:', error)

        return res.status(500).json({
            message: 'Failed to retrieve announcements.'
        });
    }
};


const updateAnnouncement = async (req, res) => {
    try {
        const { jamiyaId, announcementId } = req.params;
        const { title, body } = req.body || {};

        // Validate IDs
        if (
            !mongoose.isValidObjectId(jamiyaId) ||
            !mongoose.isValidObjectId(announcementId)
        ) {
            return res.status(400).json({
                message: 'Invalid Jamiya or Announcement ID.'
            });
        }

        // Check if at least one field is provided
        if (title === undefined && body === undefined) {
            return res.status(400).json({
                message: 'Please provide a title or body to update.'
            });
        }

        // Check if jamiya exists
        const jamiya = await Jamiya.findById(jamiyaId);

        if (!jamiya) {
            return res.status(404).json({
                message: 'Jamiya not found'
            });
        }

        // Only the organizer can update announcements
        if (jamiya.organizer.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                message: 'Only the organizer can update announcements.'
            });
        }

        // Find announcement belonging to this jamiya
        const announcement = await Announcement.findOne({
            _id: announcementId,
            jamiya: jamiyaId
        });

        if (!announcement) {
            return res.status(404).json({
                message: 'Announcement not found'
            });
        }

        // Update provided fields
        if (title !== undefined) { announcement.title = title }

        if (body !== undefined) { announcement.body = body; }

        await announcement.save();

        return res.status(200).json(announcement);

    } catch (error) {
        console.error('Update announcement error:', error);

        return res.status(500).json({
            message: 'Failed to update announcement.'
        });
    }
};


const deleteAnnouncement = async (req, res) => {
    try {
        const { jamiyaId, announcementId } = req.params;

        // Validate IDs
        if (
            !mongoose.isValidObjectId(jamiyaId) ||
            !mongoose.isValidObjectId(announcementId)
        ) {
            return res.status(400).json({
                message: 'Invalid Jamiya or Announcement ID.'
            });
        }

        // Check if jamiya exists
        const jamiya = await Jamiya.findById(jamiyaId);

        if (!jamiya) {
            return res.status(404).json({
                message: 'Jamiya not found.'
            })
        }

        // Only the organizer can delete announcements
        if (jamiya.organizer.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                message: 'Only the organizer can delete announcements.'
            });
        }


        // Find announcement belonging to this jamiya
        const announcement = await Announcement.findOne({
            _id: announcementId,
            jamiya: jamiyaId
        });

        if (!announcement) {
            return res.status(404).json({
                message: 'Announcement not found.'
            });
        }

        await announcement.deleteOne();


        return res.status(200).json({
            message: 'Announcement deleted successfully.'
        });


    } catch (error) {
        console.error('Delete announcement error:', error);

        return res.status(500).json({
            message: 'Failed to delete announcement.'
        });
    }
};



module.exports = {
    createAnnouncement,
    getAnnouncement,
    updateAnnouncement,
    deleteAnnouncement
};
